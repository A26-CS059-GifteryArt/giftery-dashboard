"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, LogOut, Store } from "lucide-react";
import { ApiError, createApiClient } from "@/lib/api/client.mjs";
import type { AdminSession } from "@/lib/api/types";
import { ErrorMessage, Header, Loading, Notice } from "./dashboard-ui";

export const api = createApiClient();
export const sessionKey = "giftery.admin.token";
type SessionContext = AdminSession & { handleUnauthorized: (error: unknown) => boolean };
const Context = createContext<SessionContext | null>(null);

export function useSession() {
  const session = useContext(Context);
  if (!session) throw new Error("Dashboard session unavailable");
  return session;
}

export function ProtectedDashboard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [problem, setProblem] = useState<{ error: unknown }>();
  const [attempt, setAttempt] = useState(0);

  const logout = useCallback(() => {
    sessionStorage.removeItem(sessionKey);
    setSession(null);
    router.replace("/admin/login");
  }, [router]);

  const handleUnauthorized = useCallback((error: unknown) => {
    if (!(error instanceof ApiError) || (error.status !== 401 && error.code !== "UNAUTHORIZED")) return false;
    logout();
    return true;
  }, [logout]);

  useEffect(() => {
    const controller = new AbortController();
    async function restore() {
      const token = sessionStorage.getItem(sessionKey);
      if (!token?.trim()) {
        router.replace("/admin/login");
        return;
      }
      try {
        const user = await api.adminMe(token, controller.signal);
        if (!controller.signal.aborted) setSession({ token, user });
      } catch (error) {
        if (!controller.signal.aborted && !handleUnauthorized(error)) setProblem({ error });
      }
    }
    void restore();
    return () => controller.abort();
  }, [attempt, handleUnauthorized, router]);

  return <>
    <Header>{session && <div className="account">
      <span><strong>{session.user.name}</strong><small>{session.user.role === "ADMIN" ? "Admin" : "Operator produksi"}</small></span>
      <button className="button outline logout" type="button" onClick={logout}><LogOut size={16} aria-hidden />Keluar</button>
    </div>}</Header>
    {session && <nav className="section-nav" aria-label="Navigasi operasional"><div className="shell nav-inner">
      <Link href="/admin" aria-current={pathname === "/admin" || pathname.startsWith("/admin/designs/") ? "page" : undefined}><ClipboardList size={17} aria-hidden />Desain produksi</Link>
      {session.user.role === "ADMIN" && <Link href="/admin/shopee-mappings" aria-current={pathname === "/admin/shopee-mappings" ? "page" : undefined}><Store size={17} aria-hidden />Pemetaan Shopee</Link>}
    </div></nav>}
    <main id="main" className="shell main">
      {session ? <Context.Provider value={{ ...session, handleUnauthorized }}>{children}</Context.Provider>
        : problem ? <Notice title="Sesi tidak dapat diperiksa" error><ErrorMessage error={problem.error} />
          <div className="actions"><button className="button outline" onClick={() => { setProblem(undefined); setAttempt(n => n + 1); }}>Coba lagi</button>
          <button className="button outline" onClick={logout}>Kembali ke login</button></div></Notice>
        : <Loading>Memeriksa sesi…</Loading>}
    </main>
  </>;
}

type Resource<T> = { data: T; error?: never } | { data?: never; error: unknown };

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const { handleUnauthorized } = useSession();
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ load: typeof load; revision: number; result: Resource<T> }>();
  const reload = () => setRevision(value => value + 1);
  useEffect(() => {
    const controller = new AbortController();
    async function fetchData() {
      try {
        const data = await load(controller.signal);
        if (!controller.signal.aborted) setState({ load, revision, result: { data } });
      } catch (error) {
        if (!controller.signal.aborted && !handleUnauthorized(error)) setState({ load, revision, result: { error } });
      }
    }
    void fetchData();
    return () => controller.abort();
  }, [load, revision, handleUnauthorized]);
  return { result: state?.load === load && state.revision === revision ? state.result : undefined, reload };
}
