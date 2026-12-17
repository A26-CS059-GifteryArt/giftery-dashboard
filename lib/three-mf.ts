import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AdminDesign, AssetDownload } from "@/lib/api/types";

export type AssemblyMode = "assembled" | "plate";

export type Parsed3mfPart = {
  name: string;
  color: string;
  positions: Float32Array;
  indices: Uint32Array;
  assembledMatrix: THREE.Matrix4;
  plateMatrix: THREE.Matrix4;
};

export type Parsed3mfModel = {
  parts: Parsed3mfPart[];
  itemCount: number;
};

const defaultPartColor = "#d4dce8";

function normalizeZipPath(path: string) {
  return path.replace(/^\/+/, "");
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Browser tidak mendukung DecompressionStream untuk membaca 3MF.");
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const result = await new Response(stream).arrayBuffer();
  return new Uint8Array(result);
}

export async function parseZip(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 22) throw new Error("Berkas bukan arsip ZIP yang valid.");

  const minOffset = Math.max(0, bytes.length - 65_557);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      const commentLength = view.getUint16(i + 20, true);
      if (i + 22 + commentLength === bytes.length) {
        eocd = i;
        break;
      }
    }
  }
  if (eocd < 0) throw new Error("Header arsip 3MF tidak valid.");

  const entryCount = view.getUint16(eocd + 10, true);
  const directorySize = view.getUint32(eocd + 12, true);
  const directoryOffset = view.getUint32(eocd + 16, true);
  if (directoryOffset + directorySize > eocd) throw new Error("Direktori arsip 3MF rusak.");

  const decoder = new TextDecoder();
  const files = new Map<string, Uint8Array>();
  let cursor = directoryOffset;

  for (let i = 0; i < entryCount; i++) {
    if (cursor + 46 > eocd || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("Entri arsip 3MF rusak.");
    }
    const compression = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    if (cursor + 46 + nameLen > eocd) throw new Error("Nama berkas arsip 3MF rusak.");
    const name = normalizeZipPath(decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen)));
    cursor += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith("/")) continue;
    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error("Header lokal arsip 3MF rusak.");
    }
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.length) throw new Error("Ukuran data entri 3MF melebihi arsip.");

    const raw = bytes.subarray(dataStart, dataEnd);
    if (compression === 0) {
      files.set(name, new Uint8Array(raw));
    } else if (compression === 8) {
      files.set(name, await inflateRaw(raw));
    } else {
      throw new Error(`Metode kompresi 3MF (${compression}) tidak didukung.`);
    }
  }

  return files;
}

function normalizeHexColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-f]{8}$/i.test(trimmed)) return trimmed.slice(0, 7).toLowerCase();
  return null;
}

function parseTransformMatrix(value: string | null | undefined): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  if (!value) return matrix;
  const numbers = value.trim().split(/\s+/).map(Number);
  if (numbers.length !== 12 || numbers.some(n => !Number.isFinite(n))) return matrix;
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22, m30, m31, m32] = numbers;
  // 3MF stores a 4x3 row-vector affine matrix [m00 m01 m02; m10 m11 m12; m20 m21 m22; m30 m31 m32].
  matrix.set(
    m00, m10, m20, m30,
    m01, m11, m21, m31,
    m02, m12, m22, m32,
    0, 0, 0, 1,
  );
  return matrix;
}

type ModelObject = {
  id: string;
  name: string;
  pid: string | null;
  pindex: string | null;
  positions?: Float32Array;
  indices?: Uint32Array;
  triangleColor?: string | null;
  components: { objectId: string; path: string | null; matrix: THREE.Matrix4 }[];
};

type ParsedModelDoc = {
  materials: Map<string, string[]>;
  objects: Map<string, ModelObject>;
  build: { objectId: string; path: string | null; matrix: THREE.Matrix4 }[];
};

function findZipEntry(files: Map<string, Uint8Array>, targetPath: string): Uint8Array | undefined {
  const normalized = normalizeZipPath(targetPath);
  const direct = files.get(normalized);
  if (direct) return direct;
  const lower = normalized.toLowerCase();
  for (const [key, data] of files) {
    if (key.toLowerCase() === lower) return data;
  }
  return undefined;
}

function getAttr(element: Element, name: string): string | null {
  return element.getAttribute(name) ?? element.getAttribute(`p:${name}`);
}

function parseModelXml(xmlBytes: Uint8Array): ParsedModelDoc {
  const xmlText = new TextDecoder().decode(xmlBytes);
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("XML model 3MF tidak valid.");

  const materials = new Map<string, string[]>();
  for (const group of Array.from(doc.getElementsByTagName("basematerials"))) {
    const id = group.getAttribute("id");
    if (!id) continue;
    const colors: string[] = [];
    for (const base of Array.from(group.getElementsByTagName("base"))) {
      colors.push(normalizeHexColor(base.getAttribute("displaycolor")) ?? defaultPartColor);
    }
    materials.set(id, colors);
  }

  const objects = new Map<string, ModelObject>();
  for (const objEl of Array.from(doc.getElementsByTagName("object"))) {
    const id = objEl.getAttribute("id");
    if (!id) continue;
    const name = objEl.getAttribute("name") ?? `object-${id}`;
    const pid = objEl.getAttribute("pid");
    const pindex = objEl.getAttribute("pindex");
    let positions: Float32Array | undefined;
    let indices: Uint32Array | undefined;
    let triangleColor: string | null = null;

    const meshEl = objEl.getElementsByTagName("mesh")[0];
    if (meshEl) {
      const vertEls = meshEl.getElementsByTagName("vertex");
      const pos = new Float32Array(vertEls.length * 3);
      for (let i = 0; i < vertEls.length; i++) {
        const v = vertEls[i];
        pos[i * 3] = Number(v.getAttribute("x") ?? 0);
        pos[i * 3 + 1] = Number(v.getAttribute("y") ?? 0);
        pos[i * 3 + 2] = Number(v.getAttribute("z") ?? 0);
      }
      const triEls = meshEl.getElementsByTagName("triangle");
      const idx = new Uint32Array(triEls.length * 3);
      for (let i = 0; i < triEls.length; i++) {
        const t = triEls[i];
        idx[i * 3] = Number(t.getAttribute("v1") ?? 0);
        idx[i * 3 + 1] = Number(t.getAttribute("v2") ?? 0);
        idx[i * 3 + 2] = Number(t.getAttribute("v3") ?? 0);
        if (i === 0) {
          const tPid = t.getAttribute("pid");
          const tPindex = t.getAttribute("p1") ?? t.getAttribute("pindex");
          if (tPid && tPindex !== null) {
            triangleColor = materials.get(tPid)?.[Number(tPindex)] ?? null;
          }
        }
      }
      if (pos.length >= 9 && idx.length >= 3) {
        positions = pos;
        indices = idx;
      }
    }

    const components: ModelObject["components"] = [];
    for (const compEl of Array.from(objEl.getElementsByTagName("component"))) {
      const objectId = compEl.getAttribute("objectid");
      if (!objectId) continue;
      components.push({
        objectId,
        path: getAttr(compEl, "path"),
        matrix: parseTransformMatrix(compEl.getAttribute("transform")),
      });
    }

    objects.set(id, { id, name, pid, pindex, positions, indices, triangleColor, components });
  }

  const build: ParsedModelDoc["build"] = [];
  const buildEl = doc.getElementsByTagName("build")[0];
  if (buildEl) {
    for (const itemEl of Array.from(buildEl.getElementsByTagName("item"))) {
      const objectId = itemEl.getAttribute("objectid");
      if (!objectId) continue;
      build.push({
        objectId,
        path: getAttr(itemEl, "path"),
        matrix: parseTransformMatrix(itemEl.getAttribute("transform")),
      });
    }
  }

  return { materials, objects, build };
}

function resolveColor(doc: ParsedModelDoc, pid: string | null, pindex: string | null): string | null {
  if (!pid || pindex === null) return null;
  const idx = Number(pindex);
  if (!Number.isInteger(idx) || idx < 0) return null;
  return doc.materials.get(pid)?.[idx] ?? null;
}

export async function parse3mf(buffer: ArrayBuffer): Promise<Parsed3mfModel> {
  const files = await parseZip(buffer);
  const rootPath = "3D/3dmodel.model";
  const rootBytes = findZipEntry(files, rootPath);
  if (!rootBytes) throw new Error("Berkas 3D/3dmodel.model tidak ditemukan di arsip 3MF.");

  const docs = new Map<string, ParsedModelDoc>();
  docs.set(rootPath.toLowerCase(), parseModelXml(rootBytes));

  const getDoc = (path: string) => {
    const normalized = normalizeZipPath(path).toLowerCase();
    const existing = docs.get(normalized);
    if (existing) return existing;
    const entry = findZipEntry(files, path);
    if (!entry) return null;
    const parsed = parseModelXml(entry);
    docs.set(normalized, parsed);
    return parsed;
  };

  const parts: Parsed3mfPart[] = [];

  function collect(
    docPath: string,
    objectId: string,
    assembledMatrix: THREE.Matrix4,
    plateMatrix: THREE.Matrix4,
    inheritedColor: string | null,
    depth: number,
  ) {
    if (depth > 16) return;
    const doc = getDoc(docPath);
    const obj = doc?.objects.get(objectId);
    if (!doc || !obj) return;

    const ownColor = resolveColor(doc, obj.pid, obj.pindex) ?? obj.triangleColor ?? inheritedColor;
    if (obj.positions && obj.indices) {
      parts.push({
        name: obj.name,
        color: ownColor ?? defaultPartColor,
        positions: obj.positions,
        indices: obj.indices,
        assembledMatrix: assembledMatrix.clone(),
        plateMatrix: plateMatrix.clone(),
      });
    }

    for (const comp of obj.components) {
      const nextDoc = comp.path ? normalizeZipPath(comp.path) : docPath;
      collect(
        nextDoc,
        comp.objectId,
        assembledMatrix.clone().multiply(comp.matrix),
        plateMatrix.clone().multiply(comp.matrix),
        ownColor,
        depth + 1,
      );
    }
  }

  const rootDoc = docs.get(rootPath.toLowerCase())!;
  if (rootDoc.build.length) {
    for (const item of rootDoc.build) {
      collect(item.path ?? rootPath, item.objectId, new THREE.Matrix4(), item.matrix, null, 0);
    }
  } else {
    for (const obj of rootDoc.objects.values()) {
      collect(rootPath, obj.id, new THREE.Matrix4(), new THREE.Matrix4(), null, 0);
    }
  }

  if (!parts.length) throw new Error("Tidak ada geometri mesh di dalam berkas 3MF.");
  return { parts, itemCount: rootDoc.build.length || parts.length };
}

export function buildThreeMfGroup(
  parsed: Parsed3mfModel,
  options?: {
    mode?: AssemblyMode;
    uvOverlay?: { image: HTMLImageElement; uvRegistration: NonNullable<AdminDesign["uvRegistration"]> };
  },
) {
  const mode = options?.mode ?? "assembled";
  const uvOverlay = options?.uvOverlay;
  const product = new THREE.Group();
  let topTarget: { mesh: THREE.Mesh; maxZ: number; cx: number; cy: number } | undefined;

  for (const part of parsed.parts) {
    const raw = new THREE.BufferGeometry();
    raw.setAttribute("position", new THREE.BufferAttribute(new Float32Array(part.positions), 3));
    raw.setIndex(new THREE.BufferAttribute(new Uint32Array(part.indices), 1));
    raw.applyMatrix4(mode === "plate" ? part.plateMatrix : part.assembledMatrix);
    const geometry = toCreasedNormals(raw, Math.PI / 6);
    raw.dispose();

    const material = new THREE.MeshStandardMaterial({
      color: part.color,
      roughness: 0.55,
      metalness: 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.name = part.name;
    product.add(mesh);

    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (box) {
      const name = part.name.toLowerCase();
      const preferred = name === "base" || name === "cap";
      const currentPreferred = topTarget?.mesh.userData.name
        ? ["base", "cap"].includes(String(topTarget.mesh.userData.name).toLowerCase())
        : false;
      if (!topTarget || (preferred && !currentPreferred) || (preferred === currentPreferred && box.max.z > topTarget.maxZ)) {
        topTarget = {
          mesh,
          maxZ: box.max.z,
          cx: (box.min.x + box.max.x) / 2,
          cy: (box.min.y + box.max.y) / 2,
        };
      }
    }
  }

  if (uvOverlay && topTarget) {
    const { image, uvRegistration } = uvOverlay;
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    const plane = new THREE.PlaneGeometry(uvRegistration.printAreaWidthMm, uvRegistration.printAreaHeightMm);
    const overlayMaterial = new THREE.MeshStandardMaterial({
      map: texture,
      transparent: true,
      roughness: 0.45,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const overlayMesh = new THREE.Mesh(plane, overlayMaterial);
    overlayMesh.position.set(topTarget.cx, topTarget.cy, topTarget.maxZ + 0.03);
    product.add(overlayMesh);
  }

  product.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(product);
  if (!bounds.isEmpty()) {
    const offsetX = -(bounds.min.x + bounds.max.x) / 2;
    const offsetY = -(bounds.min.y + bounds.max.y) / 2;
    const offsetZ = -bounds.min.z;
    for (const child of product.children) {
      child.position.x += offsetX;
      child.position.y += offsetY;
      child.position.z += offsetZ;
    }
  }

  product.rotation.x = -Math.PI / 2;
  product.updateMatrixWorld(true);
  const worldBounds = new THREE.Box3().setFromObject(product);
  const size = worldBounds.isEmpty() ? new THREE.Vector3(45, 16, 45) : worldBounds.getSize(new THREE.Vector3());
  const center = worldBounds.isEmpty() ? new THREE.Vector3(0, 8, 0) : worldBounds.getCenter(new THREE.Vector3());
  return { group: product, size, center };
}

export function disposeThreeGroup(group: THREE.Object3D) {
  group.traverse(object => {
    if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if ("map" in material && material.map instanceof THREE.Texture) {
          material.map.dispose();
        }
        material.dispose();
      }
    }
  });
}

export async function loadDownloadBuffer(download: AssetDownload, signal?: AbortSignal): Promise<ArrayBuffer> {
  if ("blob" in download) return download.blob.arrayBuffer();
  const response = await fetch(download.url, { credentials: "omit", signal });
  if (!response.ok) throw new Error("Berkas 3MF tidak dapat diunduh.");
  return response.arrayBuffer();
}

export async function loadDownloadImage(
  download: AssetDownload,
  signal?: AbortSignal,
): Promise<{ image: HTMLImageElement; revoke?: () => void }> {
  const src = "url" in download ? download.url : URL.createObjectURL(download.blob);
  const revoke = "blob" in download ? () => URL.revokeObjectURL(src) : undefined;
  try {
    const image = new window.Image();
    if ("url" in download) image.crossOrigin = "anonymous";
    image.src = src;
    await image.decode();
    if (signal?.aborted) throw signal.reason ?? new DOMException("Aborted", "AbortError");
    return { image, revoke };
  } catch (error) {
    revoke?.();
    throw error;
  }
}
