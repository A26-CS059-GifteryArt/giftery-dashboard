"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import type { AdminDesign } from "@/lib/api/types";
import { buildThreeMfGroup, disposeThreeGroup, loadDownloadBuffer, loadDownloadImage, parse3mf } from "@/lib/three-mf";
import { Loading } from "./dashboard-ui";
import { DesignAssetImage } from "./design-asset-image";
import { api, useSession } from "./session";

type PreviewState =
  | { kind: "loading" }
  | { kind: "rendered"; dataUrl: string }
  | { kind: "fallback" };

export function DesignTopPreview({ design }: { design: AdminDesign }) {
  const { token, handleUnauthorized } = useSession();
  const [state, setState] = useState<PreviewState>({ kind: "loading" });

  const threeMf = design.assets.find(asset => asset.assetType === "THREE_MF");
  const uvImage = design.assets.find(asset => asset.assetType === "UV_IMAGE");
  const fallbackAsset = design.assets.find(asset => asset.assetType === "ALIGNMENT_OVERLAY")
    ?? design.assets.find(asset => asset.assetType === "PREVIEW_PNG")
    ?? uvImage;

  useEffect(() => {
    if (!threeMf) return;

    const controller = new AbortController();
    let active = true;

    void (async () => {
      let renderer: THREE.WebGLRenderer | undefined;
      let uvCleanup: (() => void) | undefined;
      const scene = new THREE.Scene();

      try {
        const modelDownload = await api.adminAssetDownload(token, design.designCode, threeMf.id, controller.signal);
        const buffer = await loadDownloadBuffer(modelDownload, controller.signal);
        const parsed = await parse3mf(buffer);

        let uvOverlay: { image: HTMLImageElement; uvRegistration: NonNullable<AdminDesign["uvRegistration"]> } | undefined;
        if (uvImage && design.uvRegistration) {
          try {
            const imgDownload = await api.adminAssetDownload(token, design.designCode, uvImage.id, controller.signal);
            const loaded = await loadDownloadImage(imgDownload, controller.signal);
            uvCleanup = loaded.revoke;
            uvOverlay = { image: loaded.image, uvRegistration: design.uvRegistration };
          } catch {
            // Render top-down 3MF geometry even if UV overlay image cannot be loaded.
          }
        }

        if (!active || controller.signal.aborted) return;

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
        renderer.setSize(360, 360, false);
        renderer.setClearColor("#f2f5fc");
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        scene.add(new THREE.HemisphereLight(0xffffff, 0xb8bfd0, 2.9));
        const topLight = new THREE.DirectionalLight(0xffffff, 2.4);
        topLight.position.set(-25, 120, 30);
        scene.add(topLight);

        const built = buildThreeMfGroup(parsed, { mode: "assembled", uvOverlay });
        scene.add(built.group);

        const span = Math.max(built.size.x, built.size.z, 20) * 0.62;
        const camera = new THREE.OrthographicCamera(-span, span, span, -span, 1, 2000);
        camera.up.set(0, 0, -1);
        camera.position.set(built.center.x, built.center.y + 300, built.center.z);
        camera.lookAt(built.center);

        renderer.render(scene, camera);
        const dataUrl = renderer.domElement.toDataURL("image/png");
        if (active && !controller.signal.aborted) {
          setState({ kind: "rendered", dataUrl });
        }
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        handleUnauthorized(error);
        setState({ kind: "fallback" });
      } finally {
        disposeThreeGroup(scene);
        uvCleanup?.();
        renderer?.dispose();
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [design.designCode, design.uvRegistration, handleUnauthorized, threeMf, token, uvImage]);

  if (!threeMf || state.kind === "fallback") {
    return fallbackAsset ? (
      <DesignAssetImage
        key={fallbackAsset.id}
        code={design.designCode}
        asset={fallbackAsset}
        alt={`Pratinjau tampak atas ${design.title}`}
        className="preview-figure top-preview-figure"
        caption={null}
      />
    ) : (
      <div className="preview-empty"><p>Pratinjau belum tersedia.</p></div>
    );
  }

  if (state.kind === "loading") {
    return <div className="preview-empty"><Loading>Memuat tampak atas…</Loading></div>;
  }

  return <figure className="preview-figure top-preview-figure">
    {/* eslint-disable-next-line @next/next/no-img-element -- Rendered offscreen data URL of the 3MF top-down view. */}
    <img src={state.dataUrl} alt={`Pratinjau tampak atas ${design.title}`} />
  </figure>;
}
