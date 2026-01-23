"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Header from "@/components/Header";
import SankeyDiagram from "@/components/SankeyDiagram";
import ContractTable from "@/components/ContractTable";
import BidTypeChart from "@/components/BidTypeChart";
import {
  getMinistry,
  getMinistrySankey,
  getMinistryContracts,
  getMinistryStats,
  getStats,
} from "@/lib/api";
import type {
  MinistryDetail,
  MinistrySankeyData,
  MinistryStats,
  Contract,
  PaginatedResponse,
  Stats,
  SankeyNode,
} from "@/types/api";

// 現在の年度を取得（4月始まり）
function getCurrentFiscalYear(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return month >= 4 ? year : year - 1;
}

export default function MinistryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const ministryId = params.id as string;

  const [ministry, setMinistry] = useState<MinistryDetail | null>(null);
  const [sankeyData, setSankeyData] = useState<MinistrySankeyData | null>(null);
  const [ministryStats, setMinistryStats] = useState<MinistryStats | null>(null);
  const [contracts, setContracts] = useState<PaginatedResponse<Contract> | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [sankeyLoading, setSankeyLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [contractsLoading, setContractsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // フィルター
  const [selectedYear, setSelectedYear] = useState<number>(getCurrentFiscalYear());
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedBidType, setSelectedBidType] = useState<{ id: string; name: string } | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<{ id: string; name: string } | null>(null);
  const [contractPage, setContractPage] = useState(1);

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

  // 省庁基本情報を取得
  useEffect(() => {
    const loadMinistry = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getMinistry(ministryId);
        setMinistry(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "省庁情報の取得に失敗しました");
      } finally {
        setLoading(false);
      }
    };

    loadMinistry();
  }, [ministryId]);

  // 全体統計（年度選択肢用）
  useEffect(() => {
    const loadStats = async () => {
      try {
        const data = await getStats();
        setStats(data);
      } catch {
        // 無視
      }
    };

    loadStats();
  }, []);

  // 省庁統計データを取得
  useEffect(() => {
    const loadMinistryStats = async () => {
      setStatsLoading(true);
      try {
        const data = await getMinistryStats(ministryId, {
          year: selectedYear,
          month: selectedMonth || undefined,
        });
        setMinistryStats(data);
      } catch {
        setMinistryStats(null);
      } finally {
        setStatsLoading(false);
      }
    };

    loadMinistryStats();
  }, [ministryId, selectedYear, selectedMonth]);

  // サンキーデータを取得
  useEffect(() => {
    const loadSankeyData = async () => {
      setSankeyLoading(true);
      try {
        const data = await getMinistrySankey(ministryId, {
          year: selectedYear,
          month: selectedMonth || undefined,
          bid_type_id: selectedBidType?.id || undefined,
        });
        setSankeyData(data);
      } catch {
        setSankeyData(null);
      } finally {
        setSankeyLoading(false);
      }
    };

    loadSankeyData();
  }, [ministryId, selectedYear, selectedMonth, selectedBidType]);

  // 契約一覧を取得
  useEffect(() => {
    const loadContracts = async () => {
      setContractsLoading(true);
      try {
        const data = await getMinistryContracts(ministryId, {
          year: selectedYear,
          month: selectedMonth || undefined,
          bid_type_id: selectedBidType?.id || undefined,
          company_id: selectedCompany?.id || undefined,
          page: contractPage,
          page_size: 20,
        });
        setContracts(data);
      } catch {
        setContracts(null);
      } finally {
        setContractsLoading(false);
      }
    };

    loadContracts();
  }, [ministryId, selectedYear, selectedMonth, selectedBidType, selectedCompany, contractPage]);

  // フィルター変更時にページをリセット
  useEffect(() => {
    setContractPage(1);
  }, [selectedYear, selectedMonth, selectedBidType, selectedCompany]);

  const handleNodeClick = useCallback((node: SankeyNode) => {
    // 企業クリック時にフィルタを設定
    if (node.type === "company") {
      const companyId = node.id.replace("company-", "");
      setSelectedCompany({ id: companyId, name: node.name });
    }
  }, []);

  const handleBidTypeClick = useCallback((bidTypeId: string, bidTypeName: string) => {
    setSelectedBidType({ id: bidTypeId, name: bidTypeName });
  }, []);

  const handleClearFilters = useCallback(() => {
    setSelectedBidType(null);
    setSelectedCompany(null);
  }, []);

  const handleCompanyDetailClick = useCallback((companyId: string) => {
    router.push(`/companies/${companyId}`);
  }, [router]);

  // 年度選択肢
  const yearOptions = stats?.available_years.map((y) => y.year)
    || Array.from({ length: 5 }, (_, i) => getCurrentFiscalYear() - i);

  // 月選択肢
  const monthOptions = [
    { value: null, label: "全期間" },
    { value: 4, label: "4月" },
    { value: 5, label: "5月" },
    { value: 6, label: "6月" },
    { value: 7, label: "7月" },
    { value: 8, label: "8月" },
    { value: 9, label: "9月" },
    { value: 10, label: "10月" },
    { value: 11, label: "11月" },
    { value: 12, label: "12月" },
    { value: 1, label: "1月" },
    { value: 2, label: "2月" },
    { value: 3, label: "3月" },
  ];

  // サンキーデータから企業一覧を取得（ドロップダウン用）
  const companyOptions = sankeyData?.nodes
    .filter((n) => n.type === "company")
    .map((n) => ({
      id: n.id.replace("company-", ""),
      name: n.name,
    })) || [];

  // 入札方式選択肢
  const bidTypeOptions = ministryStats?.bid_type_stats.map((b) => ({
    id: b.bid_type_id,
    name: b.bid_type_name,
  })) || [];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
      </div>
    );
  }

  if (error || !ministry) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error || "省庁が見つかりません"}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* サブヘッダー */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
          <h2 className="text-lg font-semibold text-gray-900">{ministry.name}</h2>
          <p className="text-sm text-gray-500">
            コード: {ministry.code}
          </p>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        {/* 省庁基本情報 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">総契約件数</div>
            <div className="text-2xl font-bold text-gray-900">
              {ministry.total_contracts.toLocaleString()}件
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">総契約金額</div>
            <div className="text-2xl font-bold text-gray-900">
              {formatAmount(ministry.total_amount)}
            </div>
          </div>
          {ministryStats && (
            <>
              <div className="bg-white rounded-lg shadow p-4">
                <div className="text-sm text-gray-500">{selectedYear}年度 契約件数</div>
                <div className="text-2xl font-bold text-gray-900">
                  {ministryStats.total_contracts.toLocaleString()}件
                </div>
              </div>
              <div className="bg-white rounded-lg shadow p-4">
                <div className="text-sm text-gray-500">{selectedYear}年度 契約金額</div>
                <div className="text-2xl font-bold text-gray-900">
                  {formatAmount(ministryStats.total_amount)}
                </div>
              </div>
            </>
          )}
        </div>

        {/* フィルター */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-wrap gap-4 items-center">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                年度
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="block w-32 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year} className="text-gray-900">
                    {year}年度
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                月
              </label>
              <select
                value={selectedMonth ?? ""}
                onChange={(e) => setSelectedMonth(e.target.value ? Number(e.target.value) : null)}
                className="block w-32 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
              >
                {monthOptions.map((opt) => (
                  <option key={opt.label} value={opt.value ?? ""} className="text-gray-900">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                入札方式
              </label>
              <select
                value={selectedBidType?.id ?? ""}
                onChange={(e) => {
                  if (e.target.value) {
                    const bidType = bidTypeOptions.find((b) => b.id === e.target.value);
                    if (bidType) {
                      setSelectedBidType(bidType);
                    }
                  } else {
                    setSelectedBidType(null);
                  }
                }}
                className="block w-64 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
              >
                <option value="" className="text-gray-900">すべて</option>
                {bidTypeOptions.map((bidType) => (
                  <option key={bidType.id} value={bidType.id} className="text-gray-900">
                    {bidType.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                企業
              </label>
              <select
                value={selectedCompany?.id ?? ""}
                onChange={(e) => {
                  if (e.target.value) {
                    const company = companyOptions.find((c) => c.id === e.target.value);
                    if (company) {
                      setSelectedCompany(company);
                    }
                  } else {
                    setSelectedCompany(null);
                  }
                }}
                className="block w-48 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
              >
                <option value="" className="text-gray-900">すべて</option>
                {companyOptions.map((company) => (
                  <option key={company.id} value={company.id} className="text-gray-900">
                    {company.name}
                  </option>
                ))}
              </select>
            </div>

            {(selectedBidType || selectedCompany) && (
              <div className="flex items-end">
                <button
                  onClick={handleClearFilters}
                  className="px-3 py-2 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
                >
                  フィルタを解除
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 入札方式別統計 */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""} 入札方式別内訳
          </h2>

          {statsLoading && (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
            </div>
          )}

          {!statsLoading && ministryStats && ministryStats.bid_type_stats.length > 0 && (
            <>
              <p className="text-sm text-gray-500 mb-4">
                入札方式をクリックすると、サンキーダイアグラムと契約一覧を絞り込めます
              </p>
              <BidTypeChart
                data={ministryStats.bid_type_stats}
                formatAmount={formatAmount}
                onBidTypeClick={handleBidTypeClick}
                selectedBidTypeId={selectedBidType?.id}
              />
            </>
          )}

          {!statsLoading && (!ministryStats || ministryStats.bid_type_stats.length === 0) && (
            <div className="flex items-center justify-center h-64 text-gray-500">
              {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""}のデータがありません
            </div>
          )}
        </div>

        {/* サンキーダイアグラム */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""} 発注先企業フロー
            {selectedBidType && (
              <span className="text-sm font-normal text-blue-600 ml-2">
                - {selectedBidType.name}
              </span>
            )}
          </h2>

          {sankeyLoading && (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
            </div>
          )}

          {!sankeyLoading && sankeyData && sankeyData.links.length > 0 && (
            <>
              <p className="text-sm text-gray-500 mb-4">
                企業をクリックすると契約一覧を絞り込めます。ダブルクリックで企業詳細ページへ。
              </p>
              <SankeyDiagram
                data={{
                  nodes: sankeyData.nodes,
                  links: sankeyData.links,
                }}
                width={1000}
                height={Math.max(300, sankeyData.nodes.length * 40)}
                onNodeClick={handleNodeClick}
              />
            </>
          )}

          {!sankeyLoading && (!sankeyData || sankeyData.links.length === 0) && (
            <div className="flex items-center justify-center h-64 text-gray-500">
              {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""}の発注データがありません
            </div>
          )}
        </div>

        {/* 契約一覧テーブル */}
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""} 契約一覧
            {selectedBidType && (
              <span className="text-sm font-normal text-blue-600 ml-2">
                - {selectedBidType.name}
              </span>
            )}
            {selectedCompany && (
              <span className="text-sm font-normal text-green-600 ml-2">
                - {selectedCompany.name}
              </span>
            )}
            {contracts && (
              <span className="text-sm font-normal text-gray-500 ml-2">
                （{contracts.count.toLocaleString()}件）
              </span>
            )}
          </h2>

          {contractsLoading && (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
            </div>
          )}

          {!contractsLoading && contracts && contracts.results.length > 0 && (
            <>
              <ContractTable
                contracts={contracts.results}
                formatAmount={formatAmount}
                showCompany={true}
                onCompanyClick={handleCompanyDetailClick}
              />

              {/* ページネーション */}
              {contracts.total_pages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-4">
                  <button
                    onClick={() => setContractPage((p) => Math.max(1, p - 1))}
                    disabled={contractPage === 1}
                    className="px-3 py-1 rounded border border-gray-300 text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    前へ
                  </button>
                  <span className="text-sm text-gray-600">
                    {contractPage} / {contracts.total_pages}
                  </span>
                  <button
                    onClick={() => setContractPage((p) => Math.min(contracts.total_pages, p + 1))}
                    disabled={contractPage === contracts.total_pages}
                    className="px-3 py-1 rounded border border-gray-300 text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    次へ
                  </button>
                </div>
              )}
            </>
          )}

          {!contractsLoading && (!contracts || contracts.results.length === 0) && (
            <div className="flex items-center justify-center h-64 text-gray-500">
              {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""}の契約データがありません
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
