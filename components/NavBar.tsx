"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "返信作成" },
  { href: "/history", label: "履歴" },
  { href: "/faqs", label: "FAQ管理" },
];

export default function NavBar() {
  const pathname = usePathname();

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-4xl items-center gap-6 px-4 py-4">
        <span className="text-lg font-bold text-brand-700">
          AI問い合わせ返信アシスタント
        </span>
        <nav className="flex gap-4">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
                pathname === link.href
                  ? "bg-brand-600 text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
