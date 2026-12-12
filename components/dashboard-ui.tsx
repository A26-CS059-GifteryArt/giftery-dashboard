import Link from "next/link";
import { AlertCircle, Gift, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api/client.mjs";
import type { ReviewStatus } from "@/lib/api/types";
import { reviewStatuses } from "@/lib/dashboard";

export function Brand({ href = "/admin" }: { href?: string }) {
  return <Link href={href} className="brand"><span className="brand-icon"><Gift size={20} aria-hidden /></span>Giftery<span className="brand-art">Art</span></Link>;
}

export function Header({ children }: { children?: ReactNode }) {
  return <header className="topbar"><div className="shell topbar-inner">
    <Brand /><span className="workspace-label">Operasional</span>{children}
  </div></header>;
}

export function PageIntro({ tag, title, description }: { tag: string; title: string; description: string }) {
  return <div className="intro"><p className="eyebrow">{tag}</p><h1>{title}</h1><p className="description">{description}</p></div>;
}

export function Notice({ title, children, error = false }: { title: string; children?: ReactNode; error?: boolean }) {
  return <section className={`notice${error ? " notice-error" : ""}`} role={error ? "alert" : "status"}>
    {error && <AlertCircle size={22} aria-hidden />}<div><h2>{title}</h2>{children}</div>
  </section>;
}

export function Loading({ children = "Memuat data…" }: { children?: ReactNode }) {
  return <p role="status" className="loading"><LoaderCircle size={18} className="spinner" aria-hidden />{children}</p>;
}

export function ErrorMessage({ error }: { error: unknown }) {
  return <>
    <p>{error instanceof ApiError ? error.message : "Terjadi kesalahan. Silakan coba lagi."}</p>
    {error instanceof ApiError && !!error.details?.length && <ul>{error.details.map(({ field, message }, index) => <li key={`${field}-${index}`}>{message}</li>)}</ul>}
  </>;
}

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  return <span className={`pill pill-${status.toLowerCase()}`}>{reviewStatuses[status]}</span>;
}
