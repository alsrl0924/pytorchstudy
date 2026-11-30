import type { Metadata } from "next";
import "./globals.css";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  title: "PyTorch·CNN 문제은행",
  description: "PyTorch와 CNN 핵심 정리 확인 문제 110개를 풀고 해설로 복습하는 학습 페이지",
  applicationName: "PyTorch·CNN 문제은행",
  robots: { index: false, follow: false },
  icons: { icon: `${base}/favicon.svg`, shortcut: `${base}/favicon.svg`, apple: `${base}/favicon.svg` },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
