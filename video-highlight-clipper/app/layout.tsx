import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ハイライト自動切り抜きツール",
  description: "動画をアップロードすると、盛り上がっている部分を自動検知して切り抜きます",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>
        <header className="border-b border-gray-200 bg-white">
          <div className="mx-auto flex max-w-4xl items-center gap-2 px-4 py-4">
            <span className="text-xl">🎬</span>
            <h1 className="text-lg font-bold text-gray-900">
              ハイライト自動切り抜きツール
            </h1>
          </div>
        </header>
        <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
