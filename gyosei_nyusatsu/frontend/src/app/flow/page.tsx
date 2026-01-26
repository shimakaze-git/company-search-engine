"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import HierarchicalSankeyDiagram from "@/components/HierarchicalSankeyDiagram";
import { getHierarchicalSankeyData, getYears } from "@/lib/api";
import type { HierarchicalSankeyData, HierarchicalSankeyNode } from "@/types/api";

// 現在の年度を取得（4月始まり）
function getCurrentFiscalYear(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return month >= 4 ? year : year - 1;
}

export default function FlowPage() {
  const router = useRouter();
  const [sankeyData, setSankeyData] = useState<HierarchicalSankeyData | null>(null);
  const [years, setYears] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // フィルター
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [limit, setLimit] = useState<number>(20);

  const currentYear = getCurrentFiscalYear();

  // 初期データ読み込み
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const yearsData = await getYears();
        setYears(yearsData);
        setSelectedYear(currentYear);
      } catch {
        setError("データの読み込みに失敗しました");
      }
    };
    loadInitialData();
  }, [currentYear]);

  // サンキーデータ読み込み
  useEffect(() => {
    const loadSankeyData = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getHierarchicalSankeyData({
          year: selectedYear ?? undefined,
          limit,
        });
        setSankeyData(data);
      } catch {
        setError("サンキーデータの読み込みに失敗しました");
        setSankeyData(null);
      } finally {
        setLoading(false);
      }
    };

    if (years.length > 0) {
      loadSankeyData();
    }
  }, [selectedYear, limit, years.length]);

  const handleNodeClick = useCallback(
    (node: HierarchicalSankeyNode) => {
      if (node.type === "ministry") {
        router.push(`/ministries/${node.id.replace("ministry-", "")}`);
      } else {
        router.push(`/companies/${node.id.replace("company-", "")}`);
      }
    },
    [router]
  );

  const formatAmount = useCallback((value: number): string => {
    if (value >= 1000000000000) {
      return `${(value / 1000000000000).toFixed(2)}兆円`;
    } else if (value >= 100000000) {
      return `${(value / 100000000).toFixed(1)}億円`;
    } else if (value >= 10000) {
      return `${(value / 10000).toFixed(0)}万円`;
    }
    return `${value.toLocaleString()}円`;
  }, []);

  // サンキーの合計金額を計算（企業へのリンクのみ）
  const totalAmount = sankeyData?.links?.reduce((sum, link) => {
    // 企業へのリンクのみカウント（二重計上防止）
    if (link.target.startsWith("company-")) {
      return sum + link.value;
    }
    return sum;
  }, 0) ?? 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* ページヘッダー */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-slate-900">資金フロー分析</h2>
          <p className="text-slate-500 mt-1">
            中央省庁から民間企業へのお金の流れを可視化（省庁の階層構造を含む）
          </p>
        </div>

        {/* フィルターセクション */}
        <div className="card p-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* 年度フィルター */}
            <div>
              <label className="form-label">年度</label>
              <select
                value={selectedYear ?? ""}
                onChange={(e) =>
                  setSelectedYear(e.target.value ? Number(e.target.value) : null)
                }
                className="form-select"
              >
                <option value="">全年度</option>
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}年度
                  </option>
                ))}
              </select>
            </div>

            {/* 表示件数 */}
            <div>
              <label className="form-label">表示企業数</label>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="form-select"
              >
                <option value={10}>上位10社</option>
                <option value={20}>上位20社</option>
                <option value={30}>上位30社</option>
                <option value={50}>上位50社</option>
              </select>
            </div>

            {/* 合計金額表示 */}
            <div className="flex flex-col justify-end">
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                表示中の合計
              </div>
              <div className="text-xl font-bold text-slate-900 tabular-nums">
                {formatAmount(totalAmount)}
              </div>
            </div>
          </div>
        </div>

        {/* サンキーダイアグラム */}
        <div className="card p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-900">
              省庁（階層） → 企業 資金フロー
            </h3>
            <div className="text-sm text-slate-500">
              ノードをクリックで詳細ページへ
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24">
              <div className="animate-spin rounded-full h-10 w-10 border-2 border-slate-400 border-t-transparent" />
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-24 text-slate-500">
              {error}
            </div>
          ) : sankeyData && sankeyData.nodes?.length > 0 ? (
            <div className="relative">
              {/* モバイル用スワイプヒント */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 lg:hidden">
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/70 text-white text-xs rounded-full">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m-12 6h12m-12 6h12M4 7h.01M4 13h.01M4 19h.01" />
                  </svg>
                  <span>横にスワイプ</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[1100px]">
                  <HierarchicalSankeyDiagram
                    data={sankeyData}
                    width={1100}
                    height={Math.max(800, sankeyData.nodes.length * 20)}
                    onNodeClick={handleNodeClick}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center py-24 text-slate-500">
              表示するデータがありません
            </div>
          )}
        </div>

        {/* 説明セクション */}
        <div className="mt-6 card p-4">
          <h3 className="text-lg font-semibold text-slate-900 mb-3">
            グラフの見方
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-600">
            <div className="flex items-start gap-3">
              <div className="w-4 h-4 rounded mt-0.5 flex-shrink-0" style={{ backgroundColor: "#1e40af" }} />
              <div>
                <span className="font-medium text-slate-900">トップ省庁</span>
                <p>内閣府、総務省など最上位の中央省庁。</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-4 h-4 rounded mt-0.5 flex-shrink-0" style={{ backgroundColor: "#3b82f6" }} />
              <div>
                <span className="font-medium text-slate-900">子機関</span>
                <p>省庁の下にある局・庁など。</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-4 h-4 rounded mt-0.5 flex-shrink-0" style={{ backgroundColor: "#60a5fa" }} />
              <div>
                <span className="font-medium text-slate-900">下部機関</span>
                <p>さらに下の機関（地方支分部局など）。</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-4 h-4 rounded mt-0.5 flex-shrink-0" style={{ backgroundColor: "#f59e0b" }} />
              <div>
                <span className="font-medium text-slate-900">企業</span>
                <p>受注企業。契約金額の大きい順に表示。</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
