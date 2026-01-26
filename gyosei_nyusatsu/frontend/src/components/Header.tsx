"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { getCompanyList } from "@/lib/api";
import type { CompanyListResponse } from "@/types/api";

interface NavItem {
  href: string;
  label: string;
}

const navItems: NavItem[] = [
  { href: "/companies", label: "企業一覧" },
  { href: "/ministries", label: "省庁一覧" },
  { href: "/bid-types", label: "入札方式分析" },
  { href: "/flow", label: "資金フロー" },
  { href: "/about", label: "このサイトについて" },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();

  // 検索
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CompanyListResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // 検索（デバウンス）
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      setShowResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await getCompanyList({
          q: searchQuery,
          page_size: 6,
        });
        setSearchResults(results);
        setShowResults(true);
      } catch {
        setSearchResults(null);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleCompanyClick = useCallback((companyId: string) => {
    setShowResults(false);
    setSearchQuery("");
    router.push(`/companies/${companyId}`);
  }, [router]);

  const formatAmount = useCallback((value: number): string => {
    if (value >= 100000000) {
      return `${(value / 100000000).toFixed(0)}億円`;
    } else if (value >= 10000) {
      return `${(value / 10000).toFixed(0)}万円`;
    }
    return `${value.toLocaleString()}円`;
  }, []);

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* ロゴ・タイトル */}
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <div className="relative h-9 w-9 flex-shrink-0">
              <Image
                src="/logo.png"
                alt="GYOSEI NYUSATSU"
                fill
                sizes="36px"
                className="object-contain"
                priority
              />
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-900 hidden sm:block">
              GYOSEI NYUSATSU
            </span>
          </Link>

          {/* 検索バー */}
          <div className="flex-1 max-w-xl relative">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                {searching ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-400 border-t-transparent" />
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                )}
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchResults && setShowResults(true)}
                onBlur={() => setTimeout(() => setShowResults(false), 200)}
                className="block w-full p-2 pl-10 text-sm text-slate-900 border border-slate-200 rounded-lg bg-slate-50 focus:ring-2 focus:ring-slate-200 focus:bg-white focus:border-slate-400 transition-all placeholder-slate-400"
                placeholder="企業名で検索..."
              />
            </div>

            {/* 検索結果ドロップダウン */}
            {showResults && searchResults && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50">
                {searchResults.results.length > 0 ? (
                  <>
                    <ul className="divide-y divide-slate-100">
                      {searchResults.results.map((company) => (
                        <li key={company.company_id}>
                          <button
                            onClick={() => handleCompanyClick(company.company_id)}
                            className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium text-slate-900 text-sm">{company.company_name}</div>
                              <div className="text-xs text-slate-500">{company.contract_count}件の契約</div>
                            </div>
                            <div className="text-sm font-semibold text-slate-900 tabular-nums">
                              {formatAmount(company.total_amount)}
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {searchResults.count > 6 && (
                      <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-center">
                        <Link
                          href={`/companies?q=${encodeURIComponent(searchQuery)}`}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900"
                          onClick={() => setShowResults(false)}
                        >
                          他 {searchResults.count - 6} 件を見る →
                        </Link>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="px-4 py-6 text-center text-sm text-slate-500">
                    該当する企業が見つかりません
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ナビゲーション */}
          <nav className="hidden lg:flex items-center gap-1 flex-shrink-0">
            {navItems.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-slate-100 text-slate-900"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* モバイルメニューボタン */}
          <button className="lg:hidden p-2 text-slate-500 hover:text-slate-900">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
