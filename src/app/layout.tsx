import type { Metadata, Viewport } from "next";
import { AppStateProvider } from "@/context/AppStateContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "LêFoco Black · Leitura & Aprendizagem com IA",
  description:
    "Plataforma inteligente de leitura, memória pessoal, revisão espaçada e evolução intelectual com IA.",
};

export const viewport: Viewport = {
  themeColor: "#0a0b10",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark h-full antialiased">
      <body className="min-h-full bg-[#0a0b10] text-[#f3f4f8] selection:bg-[#7c6bff]/30">
        <AppStateProvider>{children}</AppStateProvider>
      </body>
    </html>
  );
}
