"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthMessage, AuthShell, inputClassName, primaryButtonClassName } from "@/app/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { getAuthErrorMessage, logAuthFailure } from "@/lib/supabase/auth-errors";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess(false);
    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = new URL("/auth/callback?next=%2Fupdate-password", window.location.origin).toString();
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (authError) {
        logAuthFailure("Şifre sıfırlama e-postası gönderimi", authError);
        setError(getAuthErrorMessage(authError));
      }
      else setSuccess(true);
    } catch (caught) {
      logAuthFailure("Şifre sıfırlama e-postası gönderimi", caught);
      setError("Şifre sıfırlama isteğini şu anda gönderemiyoruz. Lütfen biraz sonra tekrar dene. Sorun devam ederse bizimle iletişime geç.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Şifreni yenile" description="Hesabına bağlı e-posta adresine sıfırlama bağlantısı gönderelim.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthMessage>{error}</AuthMessage>}
        {success && <AuthMessage kind="success">Adres kayıtlıysa, şifre yenileme bağlantısı e-posta kutuna gönderildi. Gelen kutunu ve spam klasörünü kontrol et.</AuthMessage>}
        <label className="block text-sm font-medium text-main" htmlFor="email">E-posta
          <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClassName} placeholder="ornek@eposta.com" />
        </label>
        <button type="submit" disabled={loading || !email.trim()} className={primaryButtonClassName}>{loading ? "Gönderiliyor…" : "Sıfırlama bağlantısı gönder"}</button>
      </form>
      <p className="mt-5 text-center text-sm"><Link href="/login" className="font-semibold text-interactive hover:underline">Giriş ekranına dön</Link></p>
    </AuthShell>
  );
}
