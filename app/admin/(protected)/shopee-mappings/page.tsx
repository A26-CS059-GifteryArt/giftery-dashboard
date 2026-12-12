"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Pencil, Plus, X } from "lucide-react";
import { ErrorMessage, Loading, Notice, PageIntro } from "@/components/dashboard-ui";
import { api, useResource, useSession } from "@/components/session";
import { ApiError } from "@/lib/api/client.mjs";
import type { Category, ShopeeMapping, ShopeeMappingCreate, ShopeeMappingUpdate } from "@/lib/api/types";
import { categories, rupiah } from "@/lib/dashboard";

export default function ShopeeMappingsPage() {
  const { user } = useSession();
  return <>
    <PageIntro tag="OPERASIONAL / SHOPEE" title="Pemetaan Shopee" description="Kelola varian toko, harga, dan tautan listing yang ditampilkan kepada pelanggan." />
    {user.role === "ADMIN" ? <Mappings /> : <Forbidden />}
  </>;
}

function Forbidden() {
  return <Notice title="Akses dibatasi" error><p>Hanya admin yang dapat mengelola pemetaan Shopee.</p><Link href="/admin" className="button outline">Kembali ke desain produksi</Link></Notice>;
}

function Mappings() {
  const { token } = useSession();
  const load = useCallback((signal: AbortSignal) => api.adminShopeeMappings(token, signal), [token]);
  const { result, reload } = useResource(load);
  const [editor, setEditor] = useState<ShopeeMapping | "new">();
  const [notice, setNotice] = useState("");

  function saved() {
    setNotice(editor === "new" ? "Pemetaan berhasil ditambahkan" : "Pemetaan berhasil diperbarui");
    setEditor(undefined);
    reload();
  }

  return <>
    {notice && <Notice title={notice} />}
    <section className="list-section" aria-labelledby="mapping-list">
      <div className="section-heading"><div><h2 id="mapping-list">Varian toko</h2>{result?.data && <p>{result.data.length} pemetaan</p>}</div>
        {!editor && result?.data && <button className="button primary" onClick={() => { setEditor("new"); setNotice(""); }}><Plus size={17} aria-hidden />Tambah varian</button>}</div>
      {editor && <MappingForm key={editor === "new" ? "new" : editor.id} mapping={editor === "new" ? undefined : editor} onSaved={saved} onCancel={() => setEditor(undefined)} />}
      {!result ? <Loading />
        : result.error instanceof ApiError && result.error.status === 403 ? <Forbidden />
        : !result.data ? <Notice title="Pemetaan tidak dapat dimuat" error><ErrorMessage error={result.error} /><button className="button outline" onClick={reload}>Coba lagi</button></Notice>
        : !result.data.length ? <Notice title="Belum ada pemetaan"><p>Tambahkan varian toko untuk mulai mengelola listing.</p></Notice>
        : <div className="panel list-panel"><table className="design-table mappings-table">
          <thead><tr><th>Varian</th><th>Kategori</th><th>Harga</th><th>Konfirmasi UMKM</th><th><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>{result.data.map(mapping => <tr key={mapping.id}>
            <td><strong>{mapping.variantLabel}</strong><code>{mapping.variantKey}</code>{/^https?:\/\//i.test(mapping.shopeeUrl) && <a className="listing-link" href={mapping.shopeeUrl} target="_blank" rel="noreferrer">Buka listing <ArrowUpRight size={14} aria-hidden /></a>}</td>
            <td data-label="Kategori">{categories[mapping.category]}</td>
            <td data-label="Harga">{rupiah(mapping.priceIdr)}</td>
            <td data-label="Konfirmasi UMKM"><span className={`pill ${mapping.isSimulated ? "pill-pending_review" : "pill-verified_physical"}`}>{mapping.isSimulated ? "Simulasi" : "Terkonfirmasi"}</span></td>
            <td className="table-action"><button className="button outline" aria-label={`Ubah ${mapping.variantLabel}`} onClick={() => { setEditor(mapping); setNotice(""); }}><Pencil size={16} aria-hidden />Ubah</button></td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </>;
}

function MappingForm({ mapping, onSaved, onCancel }: { mapping?: ShopeeMapping; onSaved: () => void; onCancel: () => void }) {
  const { token, handleUnauthorized } = useSession();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ error: unknown }>();
  const [validation, setValidation] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const variantLabel = String(fields.get("variantLabel")).trim();
    const priceIdr = Number(fields.get("priceIdr"));
    const shopeeUrl = String(fields.get("shopeeUrl")).trim();
    setProblem(undefined);
    setValidation("");
    const variantKey = String(fields.get("variantKey") ?? "").trim();
    if (!variantLabel || (!mapping && !variantKey) || !Number.isSafeInteger(priceIdr) || priceIdr <= 0 || !/^https?:\/\//i.test(shopeeUrl)) {
      setValidation("Isi nama dan kode varian, harga positif dalam rupiah, serta tautan http atau https.");
      return;
    }
    const update = { variantLabel, priceIdr, shopeeUrl, isSimulated: !fields.has("confirmed") } satisfies ShopeeMappingUpdate;
    setBusy(true);
    try {
      if (mapping) await api.adminUpdateShopeeMapping(token, mapping.id, update);
      else {
        const create: ShopeeMappingCreate = { ...update, category: String(fields.get("category")) as Category, variantKey };
        await api.adminCreateShopeeMapping(token, create);
      }
      onSaved();
    } catch (error) {
      if (!handleUnauthorized(error)) setProblem({ error });
    } finally {
      setBusy(false);
    }
  }

  return <form className="panel mapping-form form-stack" onSubmit={save} aria-label={mapping ? "Ubah pemetaan" : "Tambah pemetaan"}>
    <div className="section-heading"><h3>{mapping ? `Ubah ${mapping.variantLabel}` : "Tambah varian Shopee"}</h3><button className="button outline" type="button" onClick={onCancel} disabled={busy} aria-label="Tutup formulir"><X size={17} aria-hidden /></button></div>
    {problem && <Notice title="Pemetaan tidak dapat disimpan" error><ErrorMessage error={problem.error} /></Notice>}
    {validation && <Notice title="Periksa data varian" error><p>{validation}</p></Notice>}
    <div className="mapping-fields">
      {!mapping && <>
        <label>Kategori<select name="category" required>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Kode varian<input name="variantKey" placeholder="clicker-uv-custom" required /></label>
      </>}
      <label>Nama varian<input name="variantLabel" defaultValue={mapping?.variantLabel} required /></label>
      <label>Harga (Rp)<input name="priceIdr" type="number" min="1" step="1" defaultValue={mapping?.priceIdr} required /></label>
      <label className="full-width">Tautan listing<input name="shopeeUrl" type="url" defaultValue={mapping?.shopeeUrl} placeholder="https://shopee.co.id/…" required /></label>
    </div>
    <label className="checkbox"><input name="confirmed" type="checkbox" defaultChecked={mapping ? !mapping.isSimulated : false} />Pemetaan sudah dikonfirmasi oleh UMKM</label>
    <div className="actions"><button className="button primary" disabled={busy}>{busy ? "Menyimpan…" : "Simpan pemetaan"}</button><button className="button outline" type="button" onClick={onCancel} disabled={busy}>Batal</button></div>
  </form>;
}
