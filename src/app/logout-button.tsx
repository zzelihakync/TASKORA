"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { logAuthFailure } from "@/lib/supabase/auth-errors";

export function LogoutButton({ menuItem = false }: { menuItem?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signOut();
      if (authError) {
        logAuthFailure("Çıkış", authError);
        setError("Çıkış yapılamadı. Tekrar deneyebilirsin.");
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch (caught) {
      logAuthFailure("Çıkış", caught);
      setError("Çıkış işlemi şu anda tamamlanamadı. Lütfen tekrar dene.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end">
      <button type="button" onClick={signOut} disabled={loading} className={menuItem ? "theme-transition flex min-h-10 w-full items-center gap-3 rounded-control px-3 text-left text-sm font-medium text-secondary hover:bg-danger-surface hover:text-danger active:scale-[0.99] disabled:opacity-60" : "theme-transition min-h-11 rounded-control border border-border bg-surface px-3 text-xs font-semibold text-secondary shadow-soft hover:text-interactive disabled:opacity-60 sm:px-4"}>
        {menuItem && <LogoutIcon />}
        {menuItem ? (loading ? "Çıkış yapılıyor…" : "Çıkış Yap") : <><span className="sm:hidden">{loading ? "…" : "Çıkış"}</span><span className="hidden sm:inline">{loading ? "Çıkış yapılıyor…" : "Çıkış yap"}</span></>}
      </button>
      {error && <span role="status" className={menuItem ? "mt-2 w-full max-w-[260px] rounded-lg border border-danger/20 bg-danger-surface px-3 py-2 text-xs text-danger" : "absolute right-5 top-20 max-w-[260px] rounded-lg border border-danger/20 bg-danger-surface px-3 py-2 text-xs text-danger sm:right-8"}>{error}</span>}
    </div>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-[18px] shrink-0" aria-hidden="true">
      <path d="M10 5H6.75A1.75 1.75 0 0 0 5 6.75v10.5A1.75 1.75 0 0 0 6.75 19H10m4-3 4-4-4-4m4 4H9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
