"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Download, File, Layers3 } from "lucide-react";
import { ApiError } from "@/lib/api/client.mjs";
import type { AdminDesign, DesignAsset, PhysicalTestStatus, ReviewStatus } from "@/lib/api/types";
import { categories, formatDate, physicalStatuses, productionFileLabel, reviewStatuses, rupiah } from "@/lib/dashboard";
import { ErrorMessage, Loading, Notice, PageIntro, ReviewBadge } from "./dashboard-ui";
import { api, useResource, useSession } from "./session";

export function DesignDetail({ code }: { code: string }) {
  const { token } = useSession();
  const load = useCallback((signal: AbortSignal) => api.adminDesign(token, code, signal), [code, token]);
  const { result, reload } = useResource(load);
  const [saved, setSaved] = useState(false);
  const data = result?.data;
  const unknown = result?.error instanceof ApiError && result.error.code === "DESIGN_NOT_FOUND";
  const overlay = data?.assets.find(asset => asset.assetType === "ALIGNMENT_OVERLAY");

  return <>
    <Link className="back-link" href="/admin"><ArrowLeft size={17} aria-hidden />Daftar desain</Link>
    {!data ? <>
      <PageIntro tag="OPERASIONAL / RINCIAN" title={code} description="Spesifikasi produksi desain." />
      {!result ? <Loading /> : <Notice title={unknown ? "Kode desain tidak dikenal" : "Rincian desain tidak dapat dimuat"} error>
        <ErrorMessage error={result.error} />
        {unknown ? <Link className="button outline" href="/admin">Kembali ke daftar desain</Link> : <button className="button outline" onClick={reload}>Coba lagi</button>}
      </Notice>}
    </> : <>
      <div className="detail-heading">
        <PageIntro tag={data.designCode} title={data.title} description={`${categories[data.category]} · Disetujui ${formatDate(data.approvedAt)}`} />
        <ReviewBadge status={data.reviewStatus} />
      </div>
      {saved && <Notice title="Review berhasil disimpan" />}
      <div className="detail-grid">
        <section className="panel detail-panel">
          <h2>Komponen produksi</h2>
          {!data.components.length ? <p>Belum ada komponen.</p> :
            <table className="component-table"><thead><tr><th>No.</th><th>Komponen</th><th>Slot AMS</th><th>Spesifikasi</th></tr></thead>
              <tbody>{[...data.components].sort((a, b) => a.sequenceOrder - b.sequenceOrder).map(component => <tr key={component.sequenceOrder}>
                <td>{component.sequenceOrder}</td>
                <td>{component.componentType.replaceAll("_", " ")}{component.baseColorHex && <small>{component.baseColorHex}</small>}</td>
                <td>{component.extruderSlot ?? "—"}</td>
                <td>{component.metadata ? Object.entries(component.metadata).map(([key, value]) => <small key={key}>{key}: {typeof value === "object" ? JSON.stringify(value) : String(value)}</small>) : "—"}</td>
              </tr>)}</tbody></table>}
          <h3>Filamen AMS</h3>
          <div className="slots">{[1, 2, 3, 4].map(slot => {
            const color = data.filamentSummary.find(color => color.extruderSlot === slot);
            return <div className="slot" key={slot}><span>Slot {slot}</span><strong>{color && <i style={{ backgroundColor: color.hex }} />}{color?.name ?? "Kosong"}</strong>{color && <small>{color.hex}</small>}</div>;
          })}</div>
          <h3>Varian Shopee</h3>
          <p>{data.shopee.variantLabel} · {rupiah(data.shopee.priceIdr)} · {data.shopee.isSimulated ? "Simulasi" : "Terkonfirmasi"}</p>
        </section>
        <section className="panel detail-panel align-panel">
          <h2><Layers3 size={21} aria-hidden /> Penyelarasan UV</h2>
          {overlay ? <Overlay key={overlay.id} code={code} asset={overlay} /> : <p>Overlay tidak tersedia untuk desain ini.</p>}
          {data.uvRegistration && <dl className="uv-data">
            <div><dt>Base</dt><dd>{data.uvRegistration.baseWidthMm} × {data.uvRegistration.baseHeightMm} mm</dd></div>
            <div><dt>Area cetak</dt><dd>{data.uvRegistration.printAreaWidthMm} × {data.uvRegistration.printAreaHeightMm} mm</dd></div>
            <div><dt>Offset X / Y</dt><dd>{data.uvRegistration.offsetXMm} / {data.uvRegistration.offsetYMm} mm</dd></div>
            <div><dt>Skala / Rotasi</dt><dd>{data.uvRegistration.scale} / {data.uvRegistration.rotationDeg}°</dd></div>
            <div><dt>Resolusi</dt><dd>{data.uvRegistration.dpi} DPI</dd></div>
          </dl>}
        </section>
        <section className="panel detail-panel">
          <h2>Berkas produksi</h2>
          <Files code={code} assets={data.assets} />
        </section>
        <section className="panel detail-panel">
          <h2>Review operator</h2>
          <ReviewForm design={data} onSaved={() => { setSaved(true); reload(); }} />
          {!!data.reviewLogs.length && <div className="review-history"><h3>Riwayat review</h3>{data.reviewLogs.map(log => <article key={log.id}>
            <ReviewBadge status={log.toStatus} /><small>{formatDate(log.createdAt)} · {physicalStatuses[log.physicalTestStatus]}</small>{log.notes && <p>{log.notes}</p>}
          </article>)}</div>}
        </section>
      </div>
    </>}
  </>;
}

function Overlay({ code, asset }: { code: string; asset: DesignAsset }) {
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

  if (!state) return <Loading>Memuat overlay…</Loading>;
  if (!state.src) return <Notice title="Overlay tidak dapat ditampilkan" error><ErrorMessage error={state.error} /></Notice>;
  return <figure className="overlay">
    {/* eslint-disable-next-line @next/next/no-img-element -- Overlay URLs are authenticated blobs or temporary signed URLs. */}
    <img src={state.src} alt="Overlay penyelarasan area cetak UV terhadap base 3D" referrerPolicy="no-referrer" onError={() => setState({ error: new Error("overlay") })} />
    <figcaption>{asset.fileName}</figcaption>
  </figure>;
}

function Files({ code, assets }: { code: string; assets: DesignAsset[] }) {
  const { token, handleUnauthorized } = useSession();
  const [busy, setBusy] = useState<string>();
  const [problem, setProblem] = useState<{ error: unknown }>();
  const productionFiles = assets.flatMap(asset => {
    const label = productionFileLabel(asset);
    return label ? [{ asset, label }] : [];
  });

  async function download(asset: DesignAsset) {
    setBusy(asset.id);
    setProblem(undefined);
    try {
      const file = await api.adminAssetDownload(token, code, asset.id);
      const link = document.createElement("a");
      link.download = asset.fileName;
      link.rel = "noreferrer";
      const objectUrl = "blob" in file ? URL.createObjectURL(file.blob) : null;
      if ("url" in file) link.target = "_blank";
      link.href = "url" in file ? file.url : objectUrl!;
      document.body.append(link);
      link.click();
      link.remove();
      if (objectUrl) window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      if (!handleUnauthorized(error)) setProblem({ error });
    } finally {
      setBusy(undefined);
    }
  }

  return <>
    {problem && <Notice title="Unduhan gagal" error><ErrorMessage error={problem.error} /></Notice>}
    {!productionFiles.length ? <p>Belum ada berkas produksi untuk desain ini.</p> :
      <ul className="files">{productionFiles.map(({ asset, label }) => <li key={asset.id}>
        <File size={20} aria-hidden /><div><strong>{asset.fileName}</strong><small>{label}</small></div>
        <button className="button outline" type="button" disabled={!!busy} onClick={() => download(asset)} aria-label={`Unduh ${asset.fileName}`}><Download size={17} aria-hidden />{busy === asset.id ? "Memuat…" : "Unduh"}</button>
      </li>)}</ul>}
  </>;
}

function ReviewForm({ design, onSaved }: { design: AdminDesign; onSaved: () => void }) {
  const { token, handleUnauthorized } = useSession();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ error: unknown }>();
  const latest = design.reviewLogs.reduce<AdminDesign["reviewLogs"][number] | undefined>((last, log) => !last || log.createdAt > last.createdAt ? log : last, undefined);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setProblem(undefined);
    try {
      await api.adminReview(token, design.designCode, {
        reviewStatus: String(fields.get("reviewStatus")) as ReviewStatus,
        digitalCheckPassed: fields.has("digitalCheckPassed"),
        physicalTestStatus: String(fields.get("physicalTestStatus")) as PhysicalTestStatus,
        notes: String(fields.get("notes")).trim(),
      });
      onSaved();
    } catch (error) {
      if (!handleUnauthorized(error)) setProblem({ error });
    } finally {
      setBusy(false);
    }
  }

  return <form className="form-stack" onSubmit={save}>
    {problem && <Notice title="Review tidak dapat disimpan" error><ErrorMessage error={problem.error} /></Notice>}
    <label>Status review<select name="reviewStatus" defaultValue={design.reviewStatus}>{Object.entries(reviewStatuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
    <label>Hasil uji fisik<select name="physicalTestStatus" defaultValue={latest?.physicalTestStatus ?? "NOT_TESTED"}>{Object.entries(physicalStatuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
    <label className="checkbox"><input type="checkbox" name="digitalCheckPassed" defaultChecked={latest?.digitalCheckPassed} />Pemeriksaan dimensi dan orientasi digital lulus</label>
    <label>Catatan inspeksi<textarea name="notes" rows={3} placeholder="Tambahkan catatan bila diperlukan" /></label>
    <button className="button primary" disabled={busy}>{busy ? "Menyimpan…" : "Simpan review"}</button>
  </form>;
}
