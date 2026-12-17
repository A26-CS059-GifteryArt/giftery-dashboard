"use client";

import { Fragment, useCallback, useState } from "react";
import type { FormEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { api, useResource, useSession } from "@/components/session";
import { ErrorMessage, Loading, Notice, PageIntro, ReviewBadge } from "@/components/dashboard-ui";
import { categories, formatDate, reviewStatuses } from "@/lib/dashboard";
import type { AdminDesign, AdminDesignFilters, Category, ReviewStatus } from "@/lib/api/types";

const DesignTopPreview = dynamic(
  () => import("@/components/design-top-preview").then(module => module.DesignTopPreview),
  { ssr: false, loading: () => <div className="preview-empty"><Loading>Memuat tampak atas…</Loading></div> },
);

const initial = { page: 1, limit: 8 };

export default function DesignsPage() {
  const { token } = useSession();
  const [filters, setFilters] = useState<AdminDesignFilters>(initial);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const load = useCallback((signal: AbortSignal) => api.adminDesigns(token, filters, signal), [filters, token]);
  const { result, reload } = useResource(load);
  const data = result?.data;

  function applyFilters(next: AdminDesignFilters) {
    setExpanded({});
    setFilters(next);
  }

  function togglePreview(code: string) {
    setExpanded(current => ({ ...current, [code]: !current[code] }));
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    applyFilters({
      ...initial,
      search: String(form.get("search")).trim(),
      category: String(form.get("category")) as Category || undefined,
      reviewStatus: String(form.get("reviewStatus")) as ReviewStatus || undefined,
    });
  }

  return <>
    <PageIntro tag="OPERASIONAL / DESAIN" title="Desain produksi" description="Cari desain yang sudah disetujui dan buka spesifikasi untuk persiapan cetak." />
    <form className="panel filters" onSubmit={search} onReset={() => applyFilters(initial)}>
      <label className="search-field">Kode desain atau judul<div className="input-icon"><Search size={17} aria-hidden /><input name="search" type="search" placeholder="Contoh: GFT-A8K92M" /></div></label>
      <label>Kategori<select name="category"><option value="">Semua kategori</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Status review<select name="reviewStatus"><option value="">Semua status</option>{Object.entries(reviewStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <div className="actions filter-actions"><button className="button primary">Terapkan</button><button className="button outline" type="reset">Reset</button></div>
    </form>
    <section className="list-section" aria-labelledby="design-list">
      <div className="section-heading"><h2 id="design-list">Daftar desain</h2>{data && <p aria-live="polite">{data.total} desain</p>}</div>
      {!result ? <Loading />
        : !data ? <Notice title="Daftar desain tidak dapat dimuat" error><ErrorMessage error={result.error} /><button className="button outline" onClick={reload}>Coba lagi</button></Notice>
        : !data.items.length ? <Notice title="Tidak ada desain"><p>Coba gunakan kode, judul, atau filter yang berbeda.</p></Notice>
        : <div className="panel list-panel">
          <table className="design-table">
            <thead><tr><th>Desain <ArrowDownRight size={13} aria-hidden /></th><th>Kategori</th><th>Disetujui</th><th>Status review</th><th><span className="sr-only">Aksi</span></th></tr></thead>
            <tbody>{data.items.map(design => {
              const isOpen = Boolean(expanded[design.designCode]);
              return <Fragment key={design.id}>
                <tr>
                  <td data-label="Desain"><Link className="design-title" href={`/admin/designs/${encodeURIComponent(design.designCode)}`}>{design.title}</Link><code>{design.designCode}</code></td>
                  <td data-label="Kategori">{categories[design.category]}</td>
                  <td data-label="Disetujui">{formatDate(design.approvedAt)}</td>
                  <td data-label="Status review"><ReviewBadge status={design.reviewStatus} /></td>
                  <td className="table-action">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="row-link row-toggle"
                        aria-expanded={isOpen}
                        aria-controls={`preview-${design.id}`}
                        aria-label={`Pratinjau ${design.designCode}`}
                        title="Lihat pratinjau desain"
                        onClick={() => togglePreview(design.designCode)}
                      >
                        <ChevronDown size={18} aria-hidden />
                      </button>
                      <Link className="row-link" href={`/admin/designs/${encodeURIComponent(design.designCode)}`} aria-label={`Buka ${design.designCode}`} title="Buka rincian desain">
                        <ArrowUpRight size={19} aria-hidden />
                      </Link>
                    </div>
                  </td>
                </tr>
                {isOpen && <tr className="preview-row" id={`preview-${design.id}`}>
                  <td colSpan={5}>
                    <DesignRowPreview code={design.designCode} />
                  </td>
                </tr>}
              </Fragment>;
            })}</tbody>
          </table>
          <div className="pagination">
            <p>Halaman {data.page} dari {Math.max(1, Math.ceil(data.total / data.limit))}</p>
            <div className="actions"><button className="button outline" disabled={data.page <= 1} onClick={() => applyFilters({ ...filters, page: data.page - 1 })}><ChevronLeft size={16} aria-hidden /><span>Sebelumnya</span></button>
              <button className="button outline" disabled={data.page * data.limit >= data.total} onClick={() => applyFilters({ ...filters, page: data.page + 1 })}><span>Berikutnya</span><ChevronRight size={16} aria-hidden /></button></div>
          </div>
        </div>}
    </section>
  </>;
}

function collectDesignColors(design: AdminDesign) {
  const seen = new Map<string, { hex: string; name?: string }>();
  const addColor = (hex: unknown, name?: string) => {
    if (typeof hex !== "string") return;
    const trimmed = hex.trim();
    if (!/^#[0-9a-f]{6}$/i.test(trimmed)) return;
    const key = trimmed.toUpperCase();
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, { hex: key, name: name?.trim() || undefined });
    } else if (!existing.name && name?.trim()) {
      existing.name = name.trim();
    }
  };

  for (const filament of design.filamentSummary) {
    addColor(filament.hex, filament.name);
  }
  for (const component of design.components) {
    addColor(component.baseColorHex);
    addColor(component.metadata?.textColorHex);
    addColor(component.metadata?.bodyColorHex);
  }
  return Array.from(seen.values());
}

function DesignRowPreview({ code }: { code: string }) {
  const { token } = useSession();
  const load = useCallback((signal: AbortSignal) => api.adminDesign(token, code, signal), [code, token]);
  const { result, reload } = useResource(load);

  if (!result) {
    return <div className="row-preview-state"><Loading>Memuat pratinjau desain…</Loading></div>;
  }

  const data = result.data;
  if (!data) {
    return <div className="row-preview-state">
      <Notice title="Pratinjau tidak dapat dimuat" error>
        <ErrorMessage error={result.error} />
        <button type="button" className="button outline" onClick={reload}>Coba lagi</button>
      </Notice>
    </div>;
  }

  const colors = collectDesignColors(data);

  return <div className="row-preview">
    <DesignTopPreview design={data} />
    <div className="row-preview-colors">
      <h3>Warna</h3>
      {colors.length ? <div className="preview-filaments">
        {colors.map(color => <span key={color.hex} className="slot">
          <i style={{ backgroundColor: color.hex }} />
          <span>{color.name ?? color.hex}</span>
          {color.name && <small>{color.hex}</small>}
        </span>)}
      </div> : <p>Belum ada data warna.</p>}
    </div>
  </div>;
}
