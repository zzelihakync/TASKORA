"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useTheme } from "@/app/theme-provider";
import { createClient } from "@/lib/supabase/client";
import { getAuthErrorMessage, logAuthFailure } from "@/lib/supabase/auth-errors";

const fieldClassName = "mt-1.5 min-h-12 w-full rounded-control border border-border bg-background px-3.5 text-sm text-main outline-none transition placeholder:text-secondary focus:border-primary focus:ring-4 focus:ring-primary/10";
const buttonClassName = "min-h-11 rounded-control bg-primary px-4 text-sm font-semibold text-on-primary transition hover:bg-primary-dark disabled:cursor-wait disabled:opacity-60";

function formatAccountDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("tr-TR", { dateStyle: "long" }).format(date);
}

export function ProfileSettings({
  email,
  createdAt,
  initialFirstName,
  initialLastName,
}: {
  email: string;
  createdAt: string;
  initialFirstName: string;
  initialLastName: string;
}) {
  const { toggleTheme } = useTheme();
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [profileStatus, setProfileStatus] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileStatus(null);
    setProfileLoading(true);

    try {
      const supabase = createClient();
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) {
        if (userError) logAuthFailure("Profil bilgilerini doğrulama", userError);
        setProfileStatus({ kind: "error", text: "Oturumun doğrulanamadı. Yeniden giriş yapıp tekrar dene." });
        return;
      }

      const { error } = await supabase.auth.updateUser({
        data: {
          ...data.user.user_metadata,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
        },
      });
      if (error) {
        logAuthFailure("Profil bilgilerini kaydetme", error);
        setProfileStatus({ kind: "error", text: getAuthErrorMessage(error) });
        return;
      }
      setFirstName(firstName.trim());
      setLastName(lastName.trim());
      setProfileStatus({ kind: "success", text: "Kişisel bilgilerin kaydedildi." });
    } catch (error) {
      logAuthFailure("Profil bilgilerini kaydetme", error);
      setProfileStatus({ kind: "error", text: "Bilgilerini şu anda kaydedemiyoruz. Biraz sonra tekrar dene." });
    } finally {
      setProfileLoading(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordStatus(null);
    if (!currentPassword) {
      setPasswordStatus({ kind: "error", text: "Devam etmek için mevcut şifreni gir." });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordStatus({ kind: "error", text: "Yeni şifren en az 8 karakter olmalı." });
      return;
    }
    if (newPassword !== passwordConfirmation) {
      setPasswordStatus({ kind: "error", text: "Yeni şifreler eşleşmiyor. İki alanı kontrol et." });
      return;
    }

    setPasswordLoading(true);
    try {
      const supabase = createClient();
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user?.email) {
        if (userError) logAuthFailure("Şifre değişikliği için hesabı doğrulama", userError);
        setPasswordStatus({ kind: "error", text: "Hesabını doğrulayamadık. Yeniden giriş yapıp tekrar dene." });
        return;
      }

      const { error: passwordError } = await supabase.auth.signInWithPassword({
        email: data.user.email,
        password: currentPassword,
      });
      if (passwordError) {
        logAuthFailure("Mevcut şifreyi doğrulama", passwordError);
        setPasswordStatus({ kind: "error", text: "Mevcut şifren doğru görünmüyor. Kontrol edip tekrar dene." });
        return;
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        logAuthFailure("Şifre değiştirme", error);
        setPasswordStatus({ kind: "error", text: getAuthErrorMessage(error) });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setPasswordConfirmation("");
      setPasswordStatus({ kind: "success", text: "Şifren başarıyla değiştirildi." });
    } catch (error) {
      logAuthFailure("Şifre değiştirme", error);
      setPasswordStatus({ kind: "error", text: "Şifreni şu anda değiştiremiyoruz. Biraz sonra tekrar dene." });
    } finally {
      setPasswordLoading(false);
    }
  }

  return (
    <main className="app-page min-h-screen bg-background px-4 py-6 text-main sm:px-6 sm:py-9">
      <div className="app-shell mx-auto w-full max-w-3xl">
        <header className="mb-8 flex items-center justify-between">
          <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-sm font-medium text-secondary transition hover:bg-secondary-surface hover:text-interactive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true"><path d="m14.5 5-7 7 7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Dashboard’a dön
          </Link>
          <button type="button" onClick={toggleTheme} aria-label="Temayı değiştir" title="Açık ve koyu tema arasında geçiş yap" className="theme-transition grid size-11 place-items-center rounded-control border border-border bg-surface text-secondary shadow-soft hover:text-interactive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <svg viewBox="0 0 24 24" fill="none" className="theme-icon-sun size-[18px]" aria-hidden="true"><circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.7" /><path d="M12 2.75v2m0 14.5v2m9.25-9.25h-2m-14.5 0h-2m15.786-6.536-1.414 1.414M6.878 17.122l-1.414 1.414m13.072 0-1.414-1.414M6.878 6.878 5.464 5.464" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            <svg viewBox="0 0 24 24" fill="none" className="theme-icon-moon hidden size-[18px]" aria-hidden="true"><path d="M19.5 15.2A8 8 0 0 1 8.8 4.5 8.5 8.5 0 1 0 19.5 15.2Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </header>

        <div className="mb-7">
          <p className="mb-2 text-eyebrow font-bold tracking-[0.18em] text-interactive">HESAP AYARLARI</p>
          <h1 className="text-3xl font-semibold tracking-[-0.04em] text-main">Profilin</h1>
          <p className="mt-2 text-sm leading-6 text-secondary">Kişisel bilgilerini ve hesap güvenliğini buradan yönet.</p>
        </div>

        <section aria-labelledby="personal-info-heading" className="taskora-card theme-transition mb-5 rounded-card border border-border bg-surface p-5 shadow-soft sm:p-7">
          <div className="mb-6">
            <h2 id="personal-info-heading" className="text-lg font-semibold text-main">Kişisel bilgiler</h2>
            <p className="mt-1 text-sm text-secondary">Adın ve soyadın yalnızca hesabında saklanır.</p>
          </div>
          <form onSubmit={saveProfile} className="space-y-4">
            {profileStatus && <p role="status" aria-live="polite" className={`rounded-control border px-3 py-2.5 text-sm ${profileStatus.kind === "success" ? "border-primary/20 bg-secondary-surface text-main" : "border-danger/20 bg-danger-surface text-danger"}`}>{profileStatus.text}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-main" htmlFor="first-name">Ad
                <input id="first-name" name="first-name" autoComplete="given-name" maxLength={80} value={firstName} onChange={(event) => setFirstName(event.target.value)} className={fieldClassName} placeholder="Adın" />
              </label>
              <label className="block text-sm font-medium text-main" htmlFor="last-name">Soyad
                <input id="last-name" name="last-name" autoComplete="family-name" maxLength={80} value={lastName} onChange={(event) => setLastName(event.target.value)} className={fieldClassName} placeholder="Soyadın" />
              </label>
            </div>
            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-secondary">E-posta adresi</p>
                <p className="mt-1.5 min-h-12 break-all rounded-control border border-border bg-secondary-surface px-3.5 py-3 text-sm text-main">{email}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-secondary">Hesap oluşturulma tarihi</p>
                <p className="mt-1.5 min-h-12 rounded-control border border-border bg-secondary-surface px-3.5 py-3 text-sm text-main">{formatAccountDate(createdAt)}</p>
              </div>
            </div>
            <div className="flex justify-end border-t border-border pt-4">
              <button type="submit" disabled={profileLoading} className={buttonClassName}>{profileLoading ? "Kaydediliyor…" : "Bilgileri kaydet"}</button>
            </div>
          </form>
        </section>

        <section aria-labelledby="security-heading" className="taskora-card theme-transition rounded-card border border-border bg-surface p-5 shadow-soft sm:p-7">
          <div className="mb-6">
            <h2 id="security-heading" className="text-lg font-semibold text-main">Güvenlik</h2>
            <p className="mt-1 text-sm text-secondary">Şifre değişikliğinde mevcut şifreni yeniden doğrularız.</p>
          </div>
          <form onSubmit={changePassword} className="space-y-4">
            {passwordStatus && <p role="status" aria-live="polite" className={`rounded-control border px-3 py-2.5 text-sm ${passwordStatus.kind === "success" ? "border-primary/20 bg-secondary-surface text-main" : "border-danger/20 bg-danger-surface text-danger"}`}>{passwordStatus.text}</p>}
            <label className="block text-sm font-medium text-main" htmlFor="current-password">Mevcut şifre
              <input id="current-password" name="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={fieldClassName} placeholder="Mevcut şifren" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-main" htmlFor="new-password">Yeni şifre
                <input id="new-password" name="new-password" type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={fieldClassName} placeholder="En az 8 karakter" />
              </label>
              <label className="block text-sm font-medium text-main" htmlFor="password-confirmation">Yeni şifre tekrar
                <input id="password-confirmation" name="password-confirmation" type="password" autoComplete="new-password" minLength={8} required value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} className={fieldClassName} placeholder="Yeni şifreni tekrar yaz" />
              </label>
            </div>
            <div className="flex justify-end border-t border-border pt-4">
              <button type="submit" disabled={passwordLoading} className={buttonClassName}>{passwordLoading ? "Güncelleniyor…" : "Şifreyi değiştir"}</button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
