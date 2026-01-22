"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import HierarchicalSankeyDiagram from "@/components/HierarchicalSankeyDiagram";
import { getHierarchicalSankeyData, getStats } from "@/lib/api";
import type { HierarchicalSankeyData, Stats, HierarchicalSankeyNode } from "@/types/api";

// 現在の年度を取得（4月始まり）
function getCurrentFiscalYear(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return month >= 4 ? year : year - 1;
}

export default function Home() {
  const router = useRouter();
  const [sankeyData, setSankeyData] = useState<HierarchicalSankeyData | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters - デフォルトで現在の年度を設定
  const [selectedYear, setSelectedYear] = useState<number>(getCurrentFiscalYear());
  const [limit, setLimit] = useState(50);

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

  // サンキーダイアグラムを最優先で読み込む
  useEffect(() => {
    const loadSankeyData = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getHierarchicalSankeyData({
          year: selectedYear,
          limit,
        });
        setSankeyData(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "サンキーデータの取得に失敗しました");
      } finally {
        setLoading(false);
      }
    };

    loadSankeyData();
  }, [selectedYear, limit]);

  // 統計データは補助的に取得（失敗しても問題なし）
  useEffect(() => {
    const loadStats = async () => {
      try {
        const statsData = await getStats();
        setStats(statsData);
      } catch {
        // 統計データの取得失敗は無視
      }
    };

    loadStats();
  }, []);

  const handleNodeClick = useCallback((node: HierarchicalSankeyNode) => {
    if (node.type === "company") {
      const companyId = node.id.replace("company-", "");
      router.push(`/companies/${companyId}`);
    }
    // 省庁クリック時は今後の拡張で詳細ページへ遷移させる予定
  }, [router]);

  // 年度選択肢（statsがあればそこから、なければ直近5年）
  const yearOptions = stats?.available_years.map((y) => y.year)
    || Array.from({ length: 5 }, (_, i) => getCurrentFiscalYear() - i);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-bold text-gray-900">
            公共調達データ可視化
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            中央省庁から民間企業へのお金の流れを可視化
          </p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">総契約件数</div>
              <div className="text-2xl font-bold text-gray-900">
                {stats.total_contracts.toLocaleString()}件
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">総契約金額</div>
              <div className="text-2xl font-bold text-gray-900">
                {formatAmount(stats.total_amount)}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">登録企業数</div>
              <div className="text-2xl font-bold text-gray-900">
                {stats.total_companies.toLocaleString()}社
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">府省数</div>
              <div className="text-2xl font-bold text-gray-900">
                {stats.total_ministries}機関
              </div>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-wrap gap-4 items-center">
            {/* Year selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                年度
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="block w-32 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}年度
                  </option>
                ))}
              </select>
            </div>

            {/* Limit selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                表示件数
              </label>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="block w-32 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
              >
                <option value={20}>上位20社</option>
                <option value={50}>上位50社</option>
                <option value={100}>上位100社</option>
              </select>
            </div>

          </div>
        </div>

        {/* Sankey Diagram */}
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {selectedYear}年度 府省階層 → 企業 資金フロー
          </h2>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
              {error}
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center h-96">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
            </div>
          )}

          {!loading && !error && sankeyData && (
            <>
              <p className="text-sm text-gray-500 mb-4">
                企業ノードをクリックすると詳細ページへ遷移します
              </p>
              <HierarchicalSankeyDiagram
                data={sankeyData}
                width={1200}
                height={1600}
                onNodeClick={handleNodeClick}
              />
            </>
          )}

          {!loading && !error && sankeyData?.nodes.length === 0 && (
            <div className="flex items-center justify-center h-96 text-gray-500">
              {selectedYear}年度のデータがありません
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t mt-8">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <p className="text-sm text-gray-500 text-center">
            データソース: 調達ポータル（政府調達情報）
          </p>
        </div>
      </footer>
    </div>
  );
}
