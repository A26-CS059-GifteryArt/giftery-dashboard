"use client";

import { useEffect, useState } from "react";
import type { DesignAsset } from "@/lib/api/types";
import { ErrorMessage, Loading, Notice } from "./dashboard-ui";
import { api, useSession } from "./session";

type Props = {
  code: string;
  asset: DesignAsset;
  alt: string;
  loadingLabel?: string;
  errorTitle?: string;
  className?: string;
  caption?: string | null;
};

export function DesignAssetImage({
  code,
  asset,
  alt,
  loadingLabel = "Memuat pratinjau…",
  errorTitle = "Pratinjau tidak dapat ditampilkan",
  className = "overlay",
  caption,
}: Props) {
  const { token, handleUnauthorized } = useSession();
  const [state, setState] = useState<{ src?: string; error?: unknown }>();

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    async function preview() {
      try {
        const download = await api.adminAssetDownload(token, code, asset.id, controller.signal);
        if (controller.signal.aborted) return;
        const src = "url" in download ? download.url : (objectUrl = URL.createObjectURL(download.blob));
        setState({ src });
      } catch (error) {
        if (!controller.signal.aborted && !handleUnauthorized(error)) setState({ error });
      }
    }
    void preview();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [asset.id, code, handleUnauthorized, token]);

  if (!state) return <Loading>{loadingLabel}</Loading>;
  if (!state.src) return <Notice title={errorTitle} error><ErrorMessage error={state.error} /></Notice>;

  return <figure className={className}>
    {/* eslint-disable-next-line @next/next/no-img-element -- Asset URLs are authenticated blobs or temporary signed URLs. */}
    <img src={state.src} alt={alt} referrerPolicy="no-referrer" onError={() => setState({ error: new Error("asset-image") })} />
    {caption !== null && <figcaption>{caption ?? asset.fileName}</figcaption>}
  </figure>;
}
