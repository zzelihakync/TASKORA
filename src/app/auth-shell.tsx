"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useTheme } from "./theme-provider";

export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { toggleTheme } = useTheme();

  return (
    <main className="app-page min-h-screen bg-background px-4 py-6 text-main sm:px-6 sm:py-10">
      <div className="app-shell mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-md flex-col">
        <header className="mb-8 flex items-center justify-between">
          <Link href="/login" className="flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <span className="grid size-10 place-items-center rounded-[14px] bg-primary text-white shadow-sm shadow-primary/20" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" className="size-5">
                <path d="M6.5 6.5h5M6.5 11.5h3M6.5 16.5h2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="m12.2 15.2 2.1 2.1 4.2-4.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-[16px] font-bold tracking-[0.09em]">TASKORA</span>
          </Link>
          <button type="button" onClick={toggleTheme} aria-label="Temayı değiştir" title="Açık ve koyu tema arasında geçiş yap" className="theme-transition grid size-11 place-items-center rounded-control border border-border bg-surface text-secondary shadow-soft hover:text-interactive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <svg viewBox="0 0 24 24" fill="none" className="theme-icon-sun size-[18px]" aria-hidden="true">
              <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.7" />
              <path d="M12 2.75v2m0 14.5v2m9.25-9.25h-2m-14.5 0h-2m15.786-6.536-1.414 1.414M6.878 17.122l-1.414 1.414m13.072 0-1.414-1.414M6.878 6.878 5.464 5.464" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            <svg viewBox="0 0 24 24" fill="none" className="theme-icon-moon hidden size-[18px]" aria-hidden="true">
              <path d="M19.5 15.2A8 8 0 0 1 8.8 4.5 8.5 8.5 0 1 0 19.5 15.2Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </header>

        <section className="taskora-card theme-transition my-auto rounded-card border border-border bg-surface p-6 shadow-soft sm:p-8">
          <p className="mb-2 text-eyebrow font-bold tracking-[0.18em] text-interactive">KİŞİSEL ALANIN</p>
          <h1 className="text-2xl font-semibold tracking-tight text-main">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-secondary">{description}</p>
          <div className="mt-6">{children}</div>
        </section>
        <p className="mt-6 text-center text-xs text-secondary">Görevlerini kendi hızında düzenle.</p>
      </div>
    </main>
  );
}

export function AuthMessage({ children, kind = "error" }: { children: ReactNode; kind?: "error" | "success" }) {
  return (
    <p role="status" aria-live="polite" className={`rounded-control border px-3 py-2.5 text-sm leading-5 ${kind === "error" ? "border-danger/20 bg-danger-surface text-danger" : "border-primary/20 bg-secondary-surface text-main"}`}>
      {children}
    </p>
  );
}

export const inputClassName = "mt-1.5 min-h-12 w-full rounded-control border border-border bg-background px-3.5 text-sm text-main outline-none transition placeholder:text-secondary focus:border-primary focus:ring-4 focus:ring-primary/10";
export const primaryButtonClassName = "min-h-12 w-full rounded-control bg-primary px-4 text-sm font-semibold text-on-primary transition hover:bg-primary-dark active:scale-[0.99] disabled:cursor-wait disabled:opacity-60";
