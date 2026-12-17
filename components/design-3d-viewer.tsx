"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { AdminDesign } from "@/lib/api/types";
import {
  buildThreeMfGroup,
  disposeThreeGroup,
  loadDownloadBuffer,
  loadDownloadImage,
  parse3mf,
  type AssemblyMode,
  type Parsed3mfModel,
} from "@/lib/three-mf";
import { Loading } from "./dashboard-ui";
import { DesignAssetImage } from "./design-asset-image";
import { api, useSession } from "./session";

type Angle = "perspective" | "top" | "bottom";
type ViewerState = "loading" | "ready" | "fallback";
type UvOverlay = { image: HTMLImageElement; uvRegistration: NonNullable<AdminDesign["uvRegistration"]> };

type Runtime = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  center: THREE.Vector3;
  size: THREE.Vector3;
  render: () => void;
  setAngle: (angle: Angle) => void;
  setMode: (mode: AssemblyMode) => void;
  zoom: (factor: number) => void;
};

export function Design3dViewer({ design }: { design: AdminDesign }) {
  const { token, handleUnauthorized } = useSession();
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<Runtime | null>(null);
  const [angle, setAngle] = useState<Angle>("perspective");
  const [mode, setMode] = useState<AssemblyMode>("assembled");
  const [canToggleAssembly, setCanToggleAssembly] = useState(false);
  const [status, setStatus] = useState<ViewerState>("loading");

  const threeMf = design.assets.find(asset => asset.assetType === "THREE_MF");
  const uvImage = design.assets.find(asset => asset.assetType === "UV_IMAGE");
  const fallbackImage = design.assets.find(asset => asset.assetType === "PREVIEW_PNG") ?? uvImage;

  useEffect(() => {
    const element = host.current;
    if (!element || !threeMf) return;

    const controller = new AbortController();
    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    let controls: OrbitControls;
    let observer: ResizeObserver;
    let uvCleanup: (() => void) | undefined;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    } catch {
      queueMicrotask(() => { if (!disposed) setStatus("fallback"); });
      return () => { disposed = true; };
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor("#f4f1ea");
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute("aria-label", "Pratinjau 3D desain. Geser untuk memutar, gulir untuk memperbesar.");
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 1, 3000);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.minDistance = 20;
    controls.maxDistance = 1200;
    controls.maxPolarAngle = Math.PI * 0.95;
    controls.enableDamping = false;

    scene.add(new THREE.HemisphereLight(0xffffff, 0xa6a4b4, 2.8));
    const key = new THREE.DirectionalLight(0xffffff, 3);
    key.position.set(-60, 100, 60);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xcad9ff, 1.3);
    fill.position.set(70, 30, -50);
    scene.add(fill);
    const underside = new THREE.DirectionalLight(0xffffff, 1.4);
    underside.position.set(-20, -80, 30);
    scene.add(underside);

    const grid = new THREE.GridHelper(256, 25, "#94a3b8", "#cbd5e1");
    grid.position.y = -0.05;
    scene.add(grid);

    const root = new THREE.Group();
    scene.add(root);

    const render = () => renderer.render(scene, camera);
    let currentAngle: Angle = "perspective";
    let currentMode: AssemblyMode = "assembled";
    let loaded: { parsed: Parsed3mfModel; uvOverlay?: UvOverlay } | undefined;
    const center = new THREE.Vector3(0, 8, 0);
    const size = new THREE.Vector3(45, 16, 45);

    const positionCamera = (nextAngle: Angle) => {
      currentAngle = nextAngle;
      const distance = Math.max(size.x / Math.max(0.4, camera.aspect), size.z, size.y * 1.5) * 2.1;
      const direction = nextAngle === "top"
        ? new THREE.Vector3(0, 1, 0.001)
        : nextAngle === "bottom"
          ? new THREE.Vector3(0, -1, 0.001)
          : new THREE.Vector3(0.28, 0.68, 0.85);
      camera.up.set(0, nextAngle === "perspective" ? 1 : 0, nextAngle === "bottom" ? 1 : nextAngle === "top" ? -1 : 0);
      controls.target.copy(center);
      camera.position.copy(center).add(direction.normalize().multiplyScalar(distance));
      controls.update();
      grid.visible = nextAngle !== "bottom";
      render();
    };

    const applyModel = (nextMode: AssemblyMode) => {
      currentMode = nextMode;
      if (!loaded) return;
      disposeThreeGroup(root);
      root.clear();
      const built = buildThreeMfGroup(loaded.parsed, { mode: nextMode, uvOverlay: loaded.uvOverlay });
      root.add(built.group);
      center.copy(built.center);
      size.copy(built.size);
      positionCamera(currentAngle);
    };

    const runtime: Runtime = {
      renderer,
      scene,
      camera,
      controls,
      center,
      size,
      render,
      setAngle: positionCamera,
      setMode: applyModel,
      zoom: factor => {
        camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
        controls.update();
        render();
      },
    };
    live.current = runtime;
    controls.addEventListener("change", render);

    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      positionCamera(currentAngle);
    };
    observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    void (async () => {
      try {
        const modelDownload = await api.adminAssetDownload(token, design.designCode, threeMf.id, controller.signal);
        const buffer = await loadDownloadBuffer(modelDownload, controller.signal);
        const parsed = await parse3mf(buffer);

        let uvOverlay: UvOverlay | undefined;
        if (uvImage && design.uvRegistration) {
          try {
            const imgDownload = await api.adminAssetDownload(token, design.designCode, uvImage.id, controller.signal);
            const loadedImg = await loadDownloadImage(imgDownload, controller.signal);
            uvCleanup = loadedImg.revoke;
            uvOverlay = { image: loadedImg.image, uvRegistration: design.uvRegistration };
          } catch {
            // Keep rendering 3D base geometry even if UV texture cannot be fetched.
          }
        }

        if (disposed || controller.signal.aborted) return;
        loaded = { parsed, uvOverlay };
        setCanToggleAssembly(parsed.itemCount > 1);
        setStatus("ready");
        applyModel(currentMode);
      } catch (error) {
        if (disposed || controller.signal.aborted) return;
        handleUnauthorized(error);
        setStatus("fallback");
      }
    })();

    return () => {
      disposed = true;
      controller.abort();
      live.current = null;
      observer.disconnect();
      controls.removeEventListener("change", render);
      controls.dispose();
      disposeThreeGroup(scene);
      uvCleanup?.();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [design.designCode, design.uvRegistration, handleUnauthorized, threeMf, token, uvImage]);

  function changeAngle(next: Angle) {
    setAngle(next);
    live.current?.setAngle(next);
  }

  function changeMode(next: AssemblyMode) {
    setMode(next);
    live.current?.setMode(next);
  }

  if (!threeMf || status === "fallback") {
    return fallbackImage ? (
      <DesignAssetImage
        key={fallbackImage.id}
        code={design.designCode}
        asset={fallbackImage}
        alt={`Pratinjau desain ${design.title}`}
        loadingLabel="Memuat pratinjau…"
        errorTitle="Pratinjau tidak dapat ditampilkan"
        className="preview-figure detail-preview-figure"
      />
    ) : (
      <p>Pratinjau belum tersedia untuk desain ini.</p>
    );
  }

  return (
    <div className="viewer-3d">
      <div className="viewer-3d-bar">
        <div className="viewer-3d-groups">
          {canToggleAssembly && (
            <div className="viewer-3d-modes" role="group" aria-label="Mode susunan 3D">
              {([
                ["assembled", "Disatukan"],
                ["plate", "Terpisah"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`button ${mode === value ? "primary" : "outline"}`}
                  onClick={() => changeMode(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="viewer-3d-modes" role="group" aria-label="Sudut pandang kamera 3D">
            {([
              ["perspective", "Perspektif"],
              ["top", "Atas"],
              ["bottom", "Bawah"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`button ${angle === value ? "primary" : "outline"}`}
                onClick={() => changeAngle(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="viewer-3d-tools">
          <button type="button" className="row-link" aria-label="Perkecil" title="Perkecil" onClick={() => live.current?.zoom(1.18)}>
            <Minus size={16} aria-hidden />
          </button>
          <button type="button" className="row-link" aria-label="Perbesar" title="Perbesar" onClick={() => live.current?.zoom(0.85)}>
            <Plus size={16} aria-hidden />
          </button>
          <button type="button" className="row-link" aria-label="Atur ulang kamera" title="Atur ulang kamera" onClick={() => changeAngle(angle)}>
            <RotateCcw size={16} aria-hidden />
          </button>
        </div>
      </div>
      <div className="viewer-3d-stage" ref={host}>
        {status === "loading" && <div className="viewer-3d-loading"><Loading>Memuat model 3D…</Loading></div>}
      </div>
      <p className="viewer-3d-footer">Geser untuk memutar · Gulir untuk memperbesar</p>
    </div>
  );
}
