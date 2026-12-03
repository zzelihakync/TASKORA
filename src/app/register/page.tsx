"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthMessage, AuthShell, inputClassName, primaryButtonClassName } from "@/app/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { getAuthErrorMessage, logAuthFailure } from "@/lib/supabase/auth-errors";

export default function RegisterPage() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!firstName.trim()) return setError("Lütfen adını gir.");
    if (!lastName.trim()) return setError("Lütfen soyadını gir.");
    if (password.length < 8) return setError("Şifren en az 8 karakter olmalı.");
    if (password !== confirmation) return setError("Şifreler eşleşmiyor. İki alanı kontrol et.");

    setLoading(true);
    try {
      const supabase = createClient();
      const emailRedirectTo = new URL("/auth/callback?next=%2F", window.location.origin).toString();
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo,
          data: {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
          },
        },
      });
      if (authError) {
        logAuthFailure("Kayıt", authError);
        setError(getAuthErrorMessage(authError));
        return;
      }
      if (data.session) {
        router.replace("/");
        router.refresh();
      } else {
        setSuccess("Hesabın oluşturuldu. E-posta doğrulaması açıksa gelen kutuna gönderdiğimiz bağlantıyı aç; ardından giriş yapabilirsin.");
      }
    } catch (caught) {
      logAuthFailure("Kayıt", caught);
      setError("Şu anda hesabını oluşturamıyoruz. Lütfen biraz sonra tekrar dene. Sorun devam ederse bizimle iletişime geç.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Hesabını oluştur" description="Kişisel görev listeni kullanmak için ücretsiz kayıt ol.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthMessage>{error}</AuthMessage>}
        {success && <AuthMessage kind="success">{success}</AuthMessage>}
        <label className="block text-sm font-medium text-main" htmlFor="first-name">Ad
          <input id="first-name" name="first-name" type="text" autoComplete="given-name" maxLength={80} required value={firstName} onChange={(event) => setFirstName(event.target.value)} className={inputClassName} placeholder="Adın" />
        </label>
        <label className="block text-sm font-medium text-main" htmlFor="last-name">Soyad
          <input id="last-name" name="last-name" type="text" autoComplete="family-name" maxLength={80} required value={lastName} onChange={(event) => setLastName(event.target.value)} className={inputClassName} placeholder="Soyadın" />
        </label>
        <label className="block text-sm font-medium text-main" htmlFor="email">E-posta
          <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClassName} placeholder="ornek@eposta.com" />
        </label>
        <label className="block text-sm font-medium text-main" htmlFor="password">Şifre
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className={inputClassName} placeholder="En az 8 karakter" />
        </label>
        <label className="block text-sm font-medium text-main" htmlFor="confirmation">Şifre tekrar
          <input id="confirmation" name="confirmation" type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClassName} placeholder="Şifreni tekrar yaz" />
        </label>
        <button type="submit" disabled={loading || !firstName.trim() || !lastName.trim() || !email.trim() || !password || !confirmation} className={primaryButtonClassName}>{loading ? "Hesap oluşturuluyor…" : "Kayıt ol"}</button>
      </form>
      <p className="mt-5 text-center text-sm text-secondary">Zaten hesabın var mı? <Link href="/login" className="font-semibold text-interactive hover:underline">Giriş yap</Link></p>
    </AuthShell>
  );
}
