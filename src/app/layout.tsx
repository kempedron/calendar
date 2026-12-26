import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "АстраДень — Персональный календарь, привычки, новости и развлечения",
  description:
    "Личный кабинет дня: трекер привычек по датам, адаптивная лента реальных новостей с прозрачным ранжированием, развлекательный гороскоп, карты Таро и виртуальный кубик.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-[#f6f5f2] text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900">
        {children}
      </body>
    </html>
  );
}
