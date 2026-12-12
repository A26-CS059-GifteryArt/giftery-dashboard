"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { api, sessionKey } from "@/components/session";
import { ErrorMessage, Header, Notice, PageIntro } from "@/components/dashboard-ui";

export default function LoginPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ error: unknown }>();

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setProblem(undefined);
    setBusy(true);
    try {
      const { token } = await api.adminLogin({ email: String(fields.get("email")).trim(), password: String(fields.get("password")) });
      sessionStorage.setItem(sessionKey, token);
      router.replace("/admin");
    } catch (error) {
      setProblem({ error });
      setBusy(false);
    }
  }

  return <>
    <Header />
    <main id="main" className="shell login-main">
      <div className="panel login-panel">
        <div className="login-mark"><LockKeyhole size={24} aria-hidden /></div>
        <PageIntro tag="RUANG OPERASIONAL" title="Masuk ke dashboard" description="Gunakan akun admin atau operator untuk membuka desain produksi." />
        {problem && <Notice title="Tidak dapat masuk" error><ErrorMessage error={problem.error} /></Notice>}
        <form className="form-stack" onSubmit={login}>
          <label>Email<input name="email" type="email" autoComplete="username" placeholder="nama@gifteryart.id" required /></label>
          <label>Kata sandi<input name="password" type="password" autoComplete="current-password" placeholder="Masukkan kata sandi" required /></label>
          <button className="button primary" disabled={busy}>{busy ? "Sedang masuk…" : "Masuk"}<ArrowRight size={18} aria-hidden /></button>
        </form>
      </div>
    </main>
  </>;
}
