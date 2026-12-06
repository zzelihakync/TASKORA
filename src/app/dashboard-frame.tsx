"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useTheme } from "./theme-provider";
import { LogoutButton } from "./logout-button";
import { createClient } from "@/lib/supabase/client";

export function DashboardFrame({
  firstName,
  lastName,
  taskCount,
  onSelectPersonalList,
  children,
}: {
  firstName: string;
  lastName: string;
  taskCount: number;
  onSelectPersonalList?: () => void;
  children: ReactNode;
}) {
  const { toggleTheme } = useTheme();
  const [name, setName] = useState(firstName);
  const [surname, setSurname] = useState(lastName);

  useEffect(() => {
    const supabase = createClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const userMetadata = session?.user.user_metadata;
      const nextName = userMetadata?.first_name;
      const nextSurname = userMetadata?.last_name;
      setName(typeof nextName === "string" ? nextName.trim() : "");
      setSurname(typeof nextSurname === "string" ? nextSurname.trim() : "");
    });

    return () => subscription.unsubscribe();
  }, []);

  const personalList = onSelectPersonalList ? (
    <button type="button" onClick={onSelectPersonalList} aria-current="page" className="theme-transition flex w-full items-center justify-center gap-3 rounded-control bg-secondary-surface px-3 py-3 text-left text-sm font-semibold text-interactive hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
      <ListIcon />
      <span>Kişisel listem</span>
      <span className="text-xs tabular-nums text-interactive">{taskCount}</span>
    </button>
  ) : (
    <Link href="/" aria-current="page" className="theme-transition flex min-h-11 w-full items-center justify-center gap-3 rounded-control bg-secondary-surface px-3 py-3 text-sm font-semibold text-interactive hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
      <ListIcon />
      <span>Kişisel listem</span>
      <span className="text-xs tabular-nums text-interactive">{taskCount}</span>
    </Link>
  );

  return (
    <main className="app-page min-h-screen bg-background text-main">
      <button type="button" onClick={toggleTheme} aria-label="Temayı değiştir" title="Açık ve koyu tema arasında geçiş yap" className="theme-transition fixed right-4 top-4 z-50 grid size-11 place-items-center rounded-control border border-border bg-surface text-secondary shadow-soft hover:text-interactive active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:right-8 md:top-8">
        <svg viewBox="0 0 24 24" fill="none" className="theme-icon-sun size-[18px]" aria-hidden="true"><circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.7" /><path d="M12 2.75v2m0 14.5v2m9.25-9.25h-2m-14.5 0h-2m15.786-6.536-1.414 1.414M6.878 17.122l-1.414 1.414m13.072 0-1.414-1.414M6.878 6.878 5.464 5.464" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        <svg viewBox="0 0 24 24" fill="none" className="theme-icon-moon hidden size-[18px]" aria-hidden="true"><path d="M19.5 15.2A8 8 0 0 1 8.8 4.5 8.5 8.5 0 1 0 19.5 15.2Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <div className="app-shell flex min-h-screen w-full">
        <aside className="theme-transition hidden w-[250px] shrink-0 flex-col items-center border-r border-border bg-surface px-6 py-8 md:flex">
          <a href="#main-content" className="flex w-full items-center justify-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <BrandIcon />
            <span className="text-[16px] font-bold tracking-[0.09em]">TASKORA</span>
          </a>

          <nav aria-label="Ana gezinme" className="mt-12 w-full">
            <p className="mb-3 px-3 text-center text-[10px] font-bold tracking-[0.16em] text-secondary">ÇALIŞMA ALANIM</p>
            {personalList}
          </nav>

          <div className="mt-auto flex w-full flex-col items-center gap-5">
            <Link href="/profile" aria-label="Profil ve hesap ayarları" className="theme-transition flex w-fit max-w-full items-center gap-3 rounded-control border border-border bg-surface p-3 shadow-soft hover:border-primary/30 hover:bg-secondary-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary-surface text-interactive">
                <ProfileIcon />
              </span>
              <span className="min-w-0 truncate text-left text-xs font-semibold text-main">{[name, surname].filter(Boolean).join(" ")}</span>
            </Link>

            <div className="taskora-card w-fit max-w-full rounded-card border border-border bg-secondary-surface p-4">
              <div className="mx-auto mb-3 grid size-8 place-items-center rounded-full bg-surface text-interactive shadow-sm">
                <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
                  <path d="M12 3.75v2.5m0 11.5v2.5m8.25-8.25h-2.5m-11.5 0h-2.5m14.084-5.834-1.768 1.768M7.934 16.066l-1.768 1.768m11.668 0-1.768-1.768M7.934 7.934 6.166 6.166" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  <circle cx="12" cy="12" r="3.25" stroke="currentColor" strokeWidth="1.7" />
                </svg>
              </div>
              <p className="text-center text-sm font-semibold">Küçük adımlar yeter.</p>
              <p className="mt-1 text-center text-xs leading-5 text-secondary">Aklındaki işleri yaz, sırayla ilerle.</p>
            </div>
            <div className="flex w-full justify-center">
              <LogoutButton />
            </div>
          </div>
        </aside>

        <section id="main-content" className="theme-transition min-w-0 flex-1 px-page pb-10 pt-6 sm:pt-9">
          <header className="mx-auto flex w-full max-w-[860px] items-center justify-between pr-14 xl:pr-0">
            <a href="#main-content" className="flex items-center gap-2.5 md:hidden">
              <BrandIcon compact />
              <span className="text-sm font-bold tracking-[0.08em]">TASKORA</span>
            </a>
            <div className="flex items-center gap-2">
              <div className="theme-transition glass-surface flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-xs font-medium text-secondary shadow-soft">
                <span className="size-2 rounded-full bg-primary" />
                <span className="hidden sm:inline">Kişisel alan</span>
                <span className="sm:hidden">Kişisel</span>
              </div>
              <div className="md:hidden">
                <Link href="/profile" aria-label="Profil ve hesap ayarları" title="Profil ve hesap ayarları" className="theme-transition grid size-11 place-items-center rounded-control border border-border bg-surface text-secondary shadow-soft hover:text-interactive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  <ProfileIcon />
                </Link>
              </div>
              <div className="md:hidden"><LogoutButton /></div>
            </div>
          </header>

          <nav aria-label="Mobil gezinme" className="mx-auto mt-4 w-full max-w-[860px] md:hidden">
            {onSelectPersonalList ? (
              <button type="button" onClick={onSelectPersonalList} aria-current="page" className="theme-transition glass-surface flex min-h-12 w-full items-center gap-3 rounded-control border border-border bg-surface px-4 text-sm font-semibold text-interactive shadow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <ListIcon />
                <span className="flex-1 text-left">Kişisel listem</span>
                <span className="tabular-nums">{taskCount}</span>
              </button>
            ) : (
              <Link href="/" aria-current="page" className="theme-transition glass-surface flex min-h-12 w-full items-center gap-3 rounded-control border border-border bg-surface px-4 text-sm font-semibold text-interactive shadow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <ListIcon />
                <span className="flex-1 text-left">Kişisel listem</span>
                <span className="tabular-nums">{taskCount}</span>
              </Link>
            )}
          </nav>
          {children}
        </section>
      </div>
    </main>
  );
}

function BrandIcon({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`grid ${compact ? "size-9 rounded-xl" : "size-10 rounded-[14px]"} place-items-center bg-primary text-white ${compact ? "" : "shadow-sm shadow-primary/20"}`}>
      <svg viewBox="0 0 24 24" fill="none" className={compact ? "size-[18px]" : "size-5"} aria-hidden="true">
        <path d="M6.5 6.5h5M6.5 11.5h3M6.5 16.5h2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="m12.2 15.2 2.1 2.1 4.2-4.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function ProfileIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-[19px]" aria-hidden="true">
      <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.7" />
      <path d="M5.5 19.25c.65-3.1 3.05-4.75 6.5-4.75s5.85 1.65 6.5 4.75" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
      <path d="M7 4.75h10A2.25 2.25 0 0 1 19.25 7v13H4.75V7A2.25 2.25 0 0 1 7 4.75Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
