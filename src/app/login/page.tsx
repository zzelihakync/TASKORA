"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useState, type FormEvent } from "react";
import { AuthMessage, AuthShell, inputClassName, primaryButtonClassName } from "@/app/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { getAuthErrorMessage, logAuthFailure } from "@/lib/supabase/auth-errors";

export default function LoginPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-background text-sm text-secondary">Giriş ekranı yükleniyor…</main>}><LoginForm /></Suspense>;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const callbackMessage = searchParams.get("message") === "callback"
    ? "E-posta bağlantısı doğrulanamadı veya süresi doldu. Yeni bir bağlantı isteyebilirsin."
    : searchParams.get("message") === "setup"
      ? "Giriş bağlantısı şu anda tamamlanamıyor. Biraz sonra tekrar dene; sorun sürerse bizimle iletişime geç."
      : "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) {
        logAuthFailure("Giriş", authError);
        setError(getAuthErrorMessage(authError));
        return;
      }
      if (!data.session) {
        setError("Giriş tamamlandı ancak oturum oluşturulamadı. Biraz sonra tekrar dene.");
        return;
      }

      router.replace("/");
      if (process.env.NODE_ENV !== "development") router.refresh();
    } catch (caught) {
      logAuthFailure("Giriş", caught);
      setError("Giriş şu anda gerçekleştirilemiyor. Lütfen biraz sonra tekrar dene. Sorun devam ederse bizimle iletişime geç.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Tekrar hoş geldin" description="Kişisel görev listene devam etmek için giriş yap.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthMessage>{error}</AuthMessage>}
        {!error && callbackMessage && <AuthMessage>{callbackMessage}</AuthMessage>}
        <label className="block text-sm font-medium text-main" htmlFor="email">E-posta
          <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClassName} placeholder="ornek@eposta.com" />
        </label>
        <label className="block text-sm font-medium text-main" htmlFor="password">Şifre
          <input id="password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className={inputClassName} placeholder="Şifre" />
        </label>
        <div className="-mt-1 text-right">
          <Link href="/forgot-password" className="text-xs font-medium text-interactive hover:underline">Şifremi unuttum</Link>
        </div>
        <button type="submit" disabled={loading || !email.trim() || !password} className={primaryButtonClassName}>{loading ? "Giriş yapılıyor…" : "Giriş yap"}</button>
      </form>
      <p className="mt-5 text-center text-sm text-secondary">Hesabın yok mu? <Link href="/register" className="font-semibold text-interactive hover:underline">Kayıt ol</Link></p>
    </AuthShell>
  );
}
