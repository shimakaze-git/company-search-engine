"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Header from "@/components/Header";
import SankeyDiagram from "@/components/SankeyDiagram";
import ContractTable from "@/components/ContractTable";
import {
  getCompany,
  getCompanySankey,
  getCompanyContracts,
  getStats,
} from "@/lib/api";
import type {
  CompanyDetail,
  CompanySankeyData,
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

export default function CompanyDetailPage() {
  const params = useParams();
  const companyId = params.id as string;

  const [company, setCompany] = useState<CompanyDetail | null>(null);
  const [sankeyData, setSankeyData] = useState<CompanySankeyData | null>(null);
  const [contracts, setContracts] = useState<PaginatedResponse<Contract> | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [sankeyLoading, setSankeyLoading] = useState(true);
  const [contractsLoading, setContractsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // フィルター
  const [selectedYear, setSelectedYear] = useState<number>(getCurrentFiscalYear());
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedMinistry, setSelectedMinistry] = useState<{ id: string; name: string } | null>(null);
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

  // 企業基本情報を取得
  useEffect(() => {
    const loadCompany = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getCompany(companyId);
        setCompany(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "企業情報の取得に失敗しました");
      } finally {
        setLoading(false);
      }
    };

    loadCompany();
  }, [companyId]);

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

  // サンキーデータを取得
  useEffect(() => {
    const loadSankeyData = async () => {
      setSankeyLoading(true);
      try {
        const data = await getCompanySankey(companyId, {
          year: selectedYear,
          month: selectedMonth || undefined,
        });
        setSankeyData(data);
      } catch {
        setSankeyData(null);
      } finally {
        setSankeyLoading(false);
      }
    };

    loadSankeyData();
  }, [companyId, selectedYear, selectedMonth]);

  // 契約一覧を取得
  useEffect(() => {
    const loadContracts = async () => {
      setContractsLoading(true);
      try {
        const data = await getCompanyContracts(companyId, {
          year: selectedYear,
          month: selectedMonth || undefined,
          ministry_id: selectedMinistry?.id || undefined,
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
  }, [companyId, selectedYear, selectedMonth, selectedMinistry, contractPage]);

  // 年度・月・省庁が変わったらページをリセット
  useEffect(() => {
    setContractPage(1);
  }, [selectedYear, selectedMonth, selectedMinistry]);

  const handleNodeClick = useCallback((node: SankeyNode) => {
    // 省庁クリック時にフィルタを設定
    if (node.type === "ministry") {
      const ministryId = node.id.replace("ministry-", "");
      setSelectedMinistry({ id: ministryId, name: node.name });
    }
  }, []);

  const handleClearMinistryFilter = useCallback(() => {
    setSelectedMinistry(null);
  }, []);

  // サンキーデータから省庁一覧を取得（ドロップダウン用）
  const ministryOptions = sankeyData?.nodes
    .filter((n) => n.type === "ministry")
    .map((n) => ({
      id: n.id.replace("ministry-", ""),
      name: n.name,
    })) || [];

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

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error || "企業が見つかりません"}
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
          <h2 className="text-lg font-semibold text-gray-900">{company.name}</h2>
          <p className="text-sm text-gray-500">
            法人番号: {company.corporate_number}
          </p>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        {/* 企業基本情報 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">総契約件数</div>
            <div className="text-2xl font-bold text-gray-900">
              {company.total_contracts.toLocaleString()}件
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">総契約金額</div>
            <div className="text-2xl font-bold text-gray-900">
              {formatAmount(company.total_amount)}
            </div>
          </div>
          {company.address && (
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">所在地</div>
              <div className="text-sm font-medium text-gray-900 truncate">
                {company.address}
              </div>
            </div>
          )}
          {company.capital && (
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">資本金</div>
              <div className="text-2xl font-bold text-gray-900">
                {formatAmount(company.capital)}
              </div>
            </div>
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
                省庁
              </label>
              <select
                value={selectedMinistry?.id ?? ""}
                onChange={(e) => {
                  if (e.target.value) {
                    const ministry = ministryOptions.find((m) => m.id === e.target.value);
                    if (ministry) {
                      setSelectedMinistry(ministry);
                    }
                  } else {
                    setSelectedMinistry(null);
                  }
                }}
                className="block w-48 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
              >
                <option value="" className="text-gray-900">すべて</option>
                {ministryOptions.map((ministry) => (
                  <option key={ministry.id} value={ministry.id} className="text-gray-900">
                    {ministry.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedMinistry && (
              <div className="flex items-end">
                <button
                  onClick={handleClearMinistryFilter}
                  className="px-3 py-2 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
                >
                  省庁フィルタを解除
                </button>
              </div>
            )}
          </div>
        </div>

        {/* サンキーダイアグラム */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""} 省庁別受注フロー
          </h2>

          {sankeyLoading && (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
            </div>
          )}

          {!sankeyLoading && sankeyData && sankeyData.links.length > 0 && (
            <>
              <p className="text-sm text-gray-500 mb-4">
                省庁をクリックすると、契約一覧をその省庁で絞り込めます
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
              {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""}の受注データがありません
            </div>
          )}
        </div>

        {/* 契約一覧テーブル */}
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {selectedYear}年度{selectedMonth ? `${selectedMonth}月` : ""} 契約一覧
            {selectedMinistry && (
              <span className="text-sm font-normal text-blue-600 ml-2">
                - {selectedMinistry.name}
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
              <ContractTable contracts={contracts.results} formatAmount={formatAmount} />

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
