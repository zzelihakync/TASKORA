import type { AuthError } from "@supabase/supabase-js";

export function logAuthFailure(operation: string, error: unknown): void {
  if (process.env.NODE_ENV !== "development") return;

  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    const authError = error as { status?: unknown; code?: unknown; message: string };
    console.error(`[TASKORA Auth] ${operation} başarısız oldu.`, {
      status: typeof authError.status === "number" ? authError.status : null,
      code: typeof authError.code === "string" ? authError.code : null,
      message: authError.message,
    });
    return;
  }

  console.error(`[TASKORA Auth] ${operation} beklenmeyen bir hata oluştu.`);
}

export function getAuthErrorMessage(error: AuthError): string {
  const message = error.message.toLocaleLowerCase("tr-TR");

  if (message.includes("invalid login credentials")) return "E-posta veya şifre hatalı. Bilgilerini kontrol edip tekrar dene.";
  if (message.includes("email not confirmed")) return "E-posta adresin henüz doğrulanmamış. Gelen kutunu kontrol edip doğrulama bağlantısını aç.";
  if (message.includes("password should be at least") || message.includes("weak password")) return "Daha güçlü bir şifre seç. En az 8 karakter kullan.";
  if (message.includes("rate limit") || message.includes("too many requests")) return "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.";
  if (message.includes("user already registered")) return "Bu e-posta ile bir hesap zaten bulunuyor. Giriş yapmayı deneyebilirsin.";

  return "İşlem tamamlanamadı. Bağlantını kontrol edip tekrar dene.";
}
