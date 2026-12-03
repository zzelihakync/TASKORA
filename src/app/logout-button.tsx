"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { logAuthFailure } from "@/lib/supabase/auth-errors";

export function LogoutButton() {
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
      <button type="button" onClick={signOut} disabled={loading} className="theme-transition min-h-11 rounded-control border border-border bg-surface px-3 text-xs font-semibold text-secondary shadow-soft hover:text-interactive disabled:opacity-60 sm:px-4">
        <span className="sm:hidden">{loading ? "…" : "Çıkış"}</span>
        <span className="hidden sm:inline">{loading ? "Çıkış yapılıyor…" : "Çıkış yap"}</span>
      </button>
      {error && <span role="status" className="absolute right-5 top-20 max-w-[260px] rounded-lg border border-danger/20 bg-danger-surface px-3 py-2 text-xs text-danger sm:right-8">{error}</span>}
    </div>
  );
}
