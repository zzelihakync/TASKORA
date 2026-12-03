"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthMessage, AuthShell, inputClassName, primaryButtonClassName } from "@/app/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { getAuthErrorMessage, logAuthFailure } from "@/lib/supabase/auth-errors";

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) return setError("Şifren en az 8 karakter olmalı.");
    if (password !== confirmation) return setError("Şifreler eşleşmiyor. İki alanı kontrol et.");
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.updateUser({ password });
      if (authError) {
        logAuthFailure("Şifre güncelleme", authError);
        setError(getAuthErrorMessage(authError));
        return;
      }
      router.replace("/");
      router.refresh();
    } catch (caught) {
      logAuthFailure("Şifre güncelleme", caught);
      setError("Şifreni şu anda güncelleyemiyoruz. Lütfen biraz sonra tekrar dene. Sorun devam ederse bizimle iletişime geç.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Yeni şifre belirle" description="Hesabın için yeni bir şifre seç. Bu bağlantı güvenli oturum açmak için kullanılır.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthMessage>{error}</AuthMessage>}
        <label className="block text-sm font-medium text-main" htmlFor="password">Yeni şifre
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className={inputClassName} placeholder="En az 8 karakter" />
        </label>
        <label className="block text-sm font-medium text-main" htmlFor="confirmation">Yeni şifre tekrar
          <input id="confirmation" name="confirmation" type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClassName} placeholder="Şifreni tekrar yaz" />
        </label>
        <button type="submit" disabled={loading || !password || !confirmation} className={primaryButtonClassName}>{loading ? "Güncelleniyor…" : "Şifremi güncelle"}</button>
      </form>
    </AuthShell>
  );
}
