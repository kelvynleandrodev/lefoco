import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LêFoco · Leitura Gamificada com IA",
  description:
    "Fotografe seus livros, deixe a IA catalogar na sua estante e construa o hábito de leitura sem culpa no estilo Duolingo + Foco.",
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
        {children}
      </body>
    </html>
  );
}
