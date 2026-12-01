import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "./theme-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "TASKORA",
  title: "TASKORA — kişisel görev listen",
  description: "TASKORA ile görevlerini düzenle, ilerlemeni takip et ve tamamla.",
  openGraph: {
    title: "TASKORA — kişisel görev listen",
    description: "Görevlerini sade bir listede planla ve tamamla.",
    siteName: "TASKORA",
    locale: "tr_TR",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>{children}</ThemeProvider>
        <Script id="taskora-theme-init" strategy="beforeInteractive">
          {`(function(){var theme="light";try{var saved=localStorage.getItem("taskora-theme");theme=saved==="light"||saved==="dark"?saved:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");}catch{try{theme=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}catch{}}document.documentElement.dataset.theme=theme;})();`}
        </Script>
      </body>
    </html>
  );
}
