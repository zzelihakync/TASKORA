import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAuthFailure } from "@/lib/supabase/auth-errors";

function safeNextPath(value: string | null): string {
  return value === "/update-password" ? value : "/";
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const nextPath = safeNextPath(request.nextUrl.searchParams.get("next"));

  if (!code) return NextResponse.redirect(new URL("/login?message=callback", request.url));

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      logAuthFailure("E-posta doğrulama bağlantısı", error);
      return NextResponse.redirect(new URL("/login?message=callback", request.url));
    }
    return NextResponse.redirect(new URL(nextPath, request.url));
  } catch (caught) {
    logAuthFailure("E-posta doğrulama bağlantısı", caught);
    return NextResponse.redirect(new URL("/login?message=setup", request.url));
  }
}
