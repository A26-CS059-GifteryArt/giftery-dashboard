"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { api, useResource, useSession } from "@/components/session";
import { ErrorMessage, Loading, Notice, PageIntro, ReviewBadge } from "@/components/dashboard-ui";
import { categories, formatDate, reviewStatuses } from "@/lib/dashboard";
import type { AdminDesignFilters, Category, ReviewStatus } from "@/lib/api/types";

const initial = { page: 1, limit: 8 };

export default function DesignsPage() {
  const { token } = useSession();
  const [filters, setFilters] = useState<AdminDesignFilters>(initial);
  const load = useCallback((signal: AbortSignal) => api.adminDesigns(token, filters, signal), [filters, token]);
  const { result, reload } = useResource(load);
  const data = result?.data;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFilters({
      ...initial,
      search: String(form.get("search")).trim(),
      category: String(form.get("category")) as Category || undefined,
      reviewStatus: String(form.get("reviewStatus")) as ReviewStatus || undefined,
    });
  }

  return <>
    <PageIntro tag="OPERASIONAL / DESAIN" title="Desain produksi" description="Cari desain yang sudah disetujui dan buka spesifikasi untuk persiapan cetak." />
    <form className="panel filters" onSubmit={search} onReset={() => setFilters(initial)}>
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
            <tbody>{data.items.map(design => <tr key={design.id}>
              <td data-label="Desain"><Link className="design-title" href={`/admin/designs/${encodeURIComponent(design.designCode)}`}>{design.title}</Link><code>{design.designCode}</code></td>
              <td data-label="Kategori">{categories[design.category]}</td>
              <td data-label="Disetujui">{formatDate(design.approvedAt)}</td>
              <td data-label="Status review"><ReviewBadge status={design.reviewStatus} /></td>
              <td className="table-action"><Link className="row-link" href={`/admin/designs/${encodeURIComponent(design.designCode)}`} aria-label={`Buka ${design.designCode}`}><ArrowUpRight size={19} aria-hidden /></Link></td>
            </tr>)}</tbody>
          </table>
          <div className="pagination">
            <p>Halaman {data.page} dari {Math.max(1, Math.ceil(data.total / data.limit))}</p>
            <div className="actions"><button className="button outline" disabled={data.page <= 1} onClick={() => setFilters({ ...filters, page: data.page - 1 })}><ChevronLeft size={16} aria-hidden /><span>Sebelumnya</span></button>
              <button className="button outline" disabled={data.page * data.limit >= data.total} onClick={() => setFilters({ ...filters, page: data.page + 1 })}><span>Berikutnya</span><ChevronRight size={16} aria-hidden /></button></div>
          </div>
        </div>}
    </section>
  </>;
}
