"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import FeaturedSearches from "@/components/FeaturedSearches";
import HierarchicalSankeyDiagram from "@/components/HierarchicalSankeyDiagram";
import { getStats, getCompanyRanking, getHierarchicalSankeyData } from "@/lib/api";
import type { Stats, CompanyRanking, HierarchicalSankeyData, HierarchicalSankeyNode } from "@/types/api";

// 現在の年度を取得（4月始まり）
function getCurrentFiscalYear(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return month >= 4 ? year : year - 1;
}

export default function Home() {
  const router = useRouter();
  const [rankingData, setRankingData] = useState<CompanyRanking | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [sankeyData, setSankeyData] = useState<HierarchicalSankeyData | null>(null);
  const [loading, setLoading] = useState(true);

  const currentYear = getCurrentFiscalYear();

  const formatAmount = useCallback((value: number): string => {
    if (value >= 1000000000000) {
      return `${(value / 1000000000000).toFixed(2)}兆`;
    } else if (value >= 100000000) {
      return `${(value / 100000000).toFixed(1)}億`;
    } else if (value >= 10000) {
      return `${(value / 10000).toFixed(0)}万`;
    }
    return `${value.toLocaleString()}`;
  }, []);

  // 統計データを取得
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [statsData, ranking, sankey] = await Promise.all([
          getStats({ year: currentYear }),
          getCompanyRanking({ year: currentYear, limit: 5 }),
          getHierarchicalSankeyData({ year: currentYear, limit: 10 }),
        ]);
        setStats(statsData);
        setRankingData(ranking);
        setSankeyData(sankey);
      } catch {
        // エラーは無視
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [currentYear]);

  const handleSankeyNodeClick = useCallback((node: HierarchicalSankeyNode) => {
    if (node.type === "ministry") {
      router.push(`/ministries/${node.id.replace("ministry-", "")}`);
    } else {
      router.push(`/companies/${node.id.replace("company-", "")}`);
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />
      <FeaturedSearches />

      <main className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto p-4 sm:p-6">
          {/* メインレイアウト */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* 左側: タイトル + サンキーダイアグラム */}
            <div className="lg:col-span-9 flex flex-col">
              {/* タイトル・説明文 */}
              <div className="mb-4">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mb-2">
                  国と企業の契約データを、可視化する。
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                  どの企業が、どの省庁から、いくら受注したか。<br className="hidden sm:block" />
                  政府調達ポータルのデータをもとに、省庁から企業への契約の流れを追跡できます。
                </p>
              </div>

              {/* サンキーダイアグラム */}
              <div className="flex-1 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-h-[400px] lg:min-h-[500px] relative">
                {/* 年度ラベル・上位表示・リンク */}
                <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
                  <span className="text-xs text-slate-500">上位10社</span>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg shadow-sm text-sm text-slate-700">
                    <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span className="font-medium">{currentYear}年度</span>
                  </div>
                  <Link
                    href="/flow"
                    className="text-xs font-medium text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    詳しく見る →
                  </Link>
                </div>

                {/* モバイル用スワイプヒント */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 lg:hidden">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/70 text-white text-xs rounded-full">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m-12 6h12m-12 6h12M4 7h.01M4 13h.01M4 19h.01" />
                    </svg>
                    <span>横にスワイプ</span>
                  </div>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="animate-spin rounded-full h-10 w-10 border-2 border-slate-400 border-t-transparent" />
                  </div>
                ) : sankeyData && sankeyData.nodes?.length > 0 ? (
                  <div className="w-full h-full pt-14 pb-4 overflow-x-auto">
                    <div className="min-w-[900px] h-full px-4">
                      <HierarchicalSankeyDiagram
                        data={sankeyData}
                        width={900}
                        height={500}
                        onNodeClick={handleSankeyNodeClick}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-slate-500">
                    データを読み込めませんでした
                  </div>
                )}
              </div>
            </div>

            {/* 右側: サイドバー */}
            <div className="lg:col-span-3 flex flex-col gap-4">

              {/* KPIカード */}
              <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                  {currentYear}年度
                </div>

                {loading ? (
                  <div className="animate-pulse space-y-4">
                    <div className="h-8 bg-slate-200 rounded w-3/4" />
                    <div className="h-6 bg-slate-200 rounded w-1/2" />
                  </div>
                ) : stats && (
                  <>
                    <div className="mb-4">
                      <div className="text-xs text-slate-500 mb-0.5">契約総額</div>
                      <div className="text-3xl font-mono font-bold text-slate-900 tracking-tighter">
                        ¥{formatAmount(stats.total_amount)}
                        <span className="text-lg text-slate-500 font-normal ml-1">円</span>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-100">
                      <div className="text-xs text-slate-500 mb-0.5">契約件数</div>
                      <div className="text-xl font-mono font-bold text-slate-900 tracking-tighter">
                        {stats.total_contracts.toLocaleString()}
                        <span className="text-sm text-slate-500 font-normal ml-1">件</span>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-100">
                      <div className="text-xs text-slate-500 mb-0.5">受注企業数</div>
                      <div className="text-xl font-mono font-bold text-slate-900 tracking-tighter">
                        {stats.total_companies.toLocaleString()}
                        <span className="text-sm text-slate-500 font-normal ml-1">社</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* 使い方 */}
              <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm">
                <h3 className="text-xs font-bold text-slate-800 mb-4 border-b border-slate-100 pb-2">
                  使い方
                </h3>
                <ul className="space-y-4">
                  <li className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 flex-shrink-0">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">1. 検索</div>
                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                        気になる企業名を入力して検索
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 flex-shrink-0">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">2. 分析</div>
                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                        グラフで取引関係を確認
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 flex-shrink-0">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">3. 詳細</div>
                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                        個別の契約内容を確認
                      </div>
                    </div>
                  </li>
                </ul>
              </div>

              {/* 受注額ランキング */}
              <div className="flex-1 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col min-h-[200px]">
                <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50 rounded-t-xl flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-700">受注額ランキング (TOP 5)</span>
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {loading ? (
                    <div className="animate-pulse space-y-2 p-2">
                      {[...Array(5)].map((_, i) => (
                        <div key={i} className="h-10 bg-slate-100 rounded" />
                      ))}
                    </div>
                  ) : rankingData && rankingData.results.length > 0 ? (
                    rankingData.results.map((company, index) => (
                      <Link
                        key={company.company_id}
                        href={`/companies/${company.company_id}`}
                        className="group flex items-center justify-between p-2 rounded hover:bg-slate-50 cursor-pointer transition-colors mb-1"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex items-center justify-center w-5 h-5 rounded bg-slate-100 text-[10px] font-bold text-slate-600">
                            {index + 1}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-slate-800 group-hover:text-slate-900">
                              {company.company_name}
                            </div>
                          </div>
                        </div>
                        <div className="text-xs font-mono font-bold text-slate-900">
                          ¥{formatAmount(company.total_amount)}
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="flex items-center justify-center h-full text-xs text-slate-500">
                      データがありません
                    </div>
                  )}
                </div>
                <div className="p-2 border-t border-slate-50 text-center">
                  <Link
                    href="/companies"
                    className="text-[10px] font-bold text-slate-400 hover:text-slate-600"
                  >
                    すべてのランキングを見る →
                  </Link>
                </div>
              </div>

            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white flex-shrink-0">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <p className="text-xs text-slate-500 text-center">
            データソース: 調達ポータル（政府調達情報）
          </p>
        </div>
      </footer>
    </div>
  );
}
