"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Header from "@/components/Header";
import HierarchicalSankeyDiagram from "@/components/HierarchicalSankeyDiagram";
import ContractTable from "@/components/ContractTable";
import {
  getCompany,
  getCompanyHierarchicalSankey,
  getCompanyContracts,
  getStats,
  getBidTypes,
} from "@/lib/api";
import type {
  CompanyDetail,
  HierarchicalSankeyData,
  HierarchicalSankeyNode,
  Contract,
  PaginatedResponse,
  Stats,
  BidType,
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
  const [sankeyData, setSankeyData] = useState<HierarchicalSankeyData | null>(null);
  const [contracts, setContracts] = useState<PaginatedResponse<Contract> | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [sankeyLoading, setSankeyLoading] = useState(true);
  const [contractsLoading, setContractsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // フィルター
  const [selectedYear, setSelectedYear] = useState<number | null>(getCurrentFiscalYear());
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedMinistry, setSelectedMinistry] = useState<{ id: string; name: string } | null>(null);
  const [selectedBidType, setSelectedBidType] = useState<{ id: string; name: string } | null>(null);
  const [bidTypes, setBidTypes] = useState<BidType[]>([]);
  const [contractPage, setContractPage] = useState(1);

  const formatAmount = useCallback((value: number): string => {
    const absValue = Math.abs(value);
    const sign = value < 0 ? "-" : "";
    if (absValue >= 1000000000000) {
      return `${sign}${(absValue / 1000000000000).toFixed(2)}兆円`;
    } else if (absValue >= 100000000) {
      return `${sign}${(absValue / 100000000).toFixed(1)}億円`;
    } else if (absValue >= 10000) {
      return `${sign}${(absValue / 10000).toFixed(0)}万円`;
    }
    return `${sign}${absValue.toLocaleString()}円`;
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

  // 入札方式一覧を取得
  useEffect(() => {
    const loadBidTypes = async () => {
      try {
        const data = await getBidTypes();
        setBidTypes(data);
      } catch {
        // 無視
      }
    };

    loadBidTypes();
  }, []);

  // サンキーデータを取得（階層サンキー）
  useEffect(() => {
    const loadSankeyData = async () => {
      setSankeyLoading(true);
      try {
        const data = await getCompanyHierarchicalSankey(companyId, {
          year: selectedYear || undefined,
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
          year: selectedYear || undefined,
          month: selectedMonth || undefined,
          ministry_id: selectedMinistry?.id || undefined,
          bid_type_id: selectedBidType?.id || undefined,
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
  }, [companyId, selectedYear, selectedMonth, selectedMinistry, selectedBidType, contractPage]);

  // 年度・月・省庁・入札方式が変わったらページをリセット
  useEffect(() => {
    setContractPage(1);
  }, [selectedYear, selectedMonth, selectedMinistry, selectedBidType]);

  const handleNodeClick = useCallback((node: HierarchicalSankeyNode) => {
    // 省庁クリック時にフィルタを設定
    if (node.type === "ministry") {
      const ministryId = node.id.replace("ministry-", "");
      setSelectedMinistry({ id: ministryId, name: node.name });
    }
  }, []);

  // サンキーデータから省庁一覧を取得（ドロップダウン用）
  const ministryOptions = sankeyData?.nodes
    ?.filter((n) => n.type === "ministry")
    .map((n) => ({
      id: n.id.replace("ministry-", ""),
      name: n.name,
    })) || [];

  // 年度選択肢（全年度を含む）
  const yearOptions: (number | null)[] = [
    null, // 全年度
    ...(stats?.available_years.map((y) => y.year)
      || Array.from({ length: 5 }, (_, i) => getCurrentFiscalYear() - i)),
  ];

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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="card p-6 text-center">
          <div className="w-12 h-12 rounded-full bg-danger-50 flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-danger-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <p className="text-slate-700">{error || "企業が見つかりません"}</p>
        </div>
      </div>
    );
  }

  const netBalance = company.revenue_amount - company.expense_amount;
  const isPositiveBalance = netBalance >= 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />

      {/* サブヘッダー */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">{company.name}</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            法人番号: <span className="font-mono">{company.corporate_number}</span>
          </p>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* 企業基本情報 */}
        <div className="card p-5">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* 売上（国からの受注） */}
            <div className="rounded-lg bg-success-50 p-4">
              <div className="stat-label text-success-700">売上（国からの受注）</div>
              <div className="text-2xl font-bold text-success-700 mt-1 tabular-nums">
                {formatAmount(company.revenue_amount)}
              </div>
              <div className="text-xs text-success-600 mt-1">
                {company.revenue_contracts.toLocaleString()}件
              </div>
            </div>

            {/* 支出（国への支払い） */}
            <div className="rounded-lg bg-purple-50 p-4">
              <div className="stat-label text-purple-700">支出（国への支払い）</div>
              <div className="text-2xl font-bold text-purple-700 mt-1 tabular-nums">
                {formatAmount(company.expense_amount)}
              </div>
              <div className="text-xs text-purple-600 mt-1">
                {company.expense_contracts.toLocaleString()}件
              </div>
            </div>

            {/* 総取引額 */}
            <div className="rounded-lg bg-slate-100 p-4">
              <div className="stat-label">総取引額</div>
              <div className="stat-value tabular-nums">
                {formatAmount(company.total_amount)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {company.total_contracts.toLocaleString()}件
              </div>
            </div>

            {/* 国との収支 */}
            <div className={`rounded-lg p-4 ${isPositiveBalance ? "bg-primary-50" : "bg-danger-50"}`}>
              <div className={`stat-label ${isPositiveBalance ? "text-primary-700" : "text-danger-700"}`}>
                国との収支
              </div>
              <div className={`text-2xl font-bold mt-1 tabular-nums ${isPositiveBalance ? "text-primary-700" : "text-danger-700"}`}>
                {isPositiveBalance ? "+" : ""}{formatAmount(netBalance)}
              </div>
              <div className={`text-xs mt-1 ${isPositiveBalance ? "text-primary-600" : "text-danger-600"}`}>
                売上 - 支出
              </div>
            </div>

            {/* 所在地 */}
            {company.address && (
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="stat-label">所在地</div>
                <div className="text-sm font-medium text-slate-900 mt-1 truncate" title={company.address}>
                  {company.address}
                </div>
              </div>
            )}

            {/* 資本金 */}
            {company.capital && (
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="stat-label">資本金</div>
                <div className="stat-value tabular-nums">
                  {formatAmount(company.capital)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* フィルター */}
        <div className="card p-5">
          <div className="flex flex-wrap gap-4 items-end">
            <div>
              <label className="form-label">年度</label>
              <select
                value={selectedYear ?? ""}
                onChange={(e) => setSelectedYear(e.target.value ? Number(e.target.value) : null)}
                className="form-select w-32"
              >
                {yearOptions.map((year) => (
                  <option key={year ?? "all"} value={year ?? ""}>
                    {year ? `${year}年度` : "全年度"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label">月</label>
              <select
                value={selectedMonth ?? ""}
                onChange={(e) => setSelectedMonth(e.target.value ? Number(e.target.value) : null)}
                disabled={selectedYear === null}
                className="form-select w-28 disabled:bg-slate-100 disabled:cursor-not-allowed"
              >
                {monthOptions.map((opt) => (
                  <option key={opt.label} value={opt.value ?? ""}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label">省庁</label>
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
                className="form-select w-48"
              >
                <option value="">すべて</option>
                {ministryOptions.map((ministry) => (
                  <option key={ministry.id} value={ministry.id}>
                    {ministry.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label">入札方式</label>
              <select
                value={selectedBidType?.id ?? ""}
                onChange={(e) => {
                  if (e.target.value) {
                    const bt = bidTypes.find((b) => b.id === e.target.value);
                    if (bt) {
                      setSelectedBidType({ id: bt.id, name: bt.name });
                    }
                  } else {
                    setSelectedBidType(null);
                  }
                }}
                className="form-select w-56"
              >
                <option value="">すべて</option>
                {bidTypes.map((bt) => (
                  <option key={bt.id} value={bt.id}>
                    {bt.name}
                  </option>
                ))}
              </select>
            </div>

            {(selectedMinistry || selectedBidType) && (
              <button
                onClick={() => {
                  setSelectedMinistry(null);
                  setSelectedBidType(null);
                }}
                className="btn-ghost text-primary-600 hover:text-primary-700"
              >
                フィルタを解除
              </button>
            )}
          </div>
        </div>

        {/* サンキーダイアグラム */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">
              {selectedYear ? `${selectedYear}年度` : "全年度"}{selectedMonth ? `${selectedMonth}月` : ""} 省庁別受注フロー
            </h2>
          </div>

          {sankeyLoading && (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary-600 border-t-transparent" />
            </div>
          )}

          {!sankeyLoading && sankeyData && sankeyData.links?.length > 0 && (
            <>
              <p className="section-subtitle mb-4">
                省庁をクリックすると、契約一覧をその省庁で絞り込めます
              </p>
              <div className="overflow-x-auto">
                <HierarchicalSankeyDiagram
                  data={sankeyData}
                  width={1000}
                  height={Math.max(400, (sankeyData.nodes?.length || 0) * 30)}
                  onNodeClick={handleNodeClick}
                />
              </div>
            </>
          )}

          {!sankeyLoading && (!sankeyData || !sankeyData.links?.length) && (
            <div className="flex items-center justify-center h-64 text-slate-500">
              {selectedYear ? `${selectedYear}年度` : "全年度"}{selectedMonth ? `${selectedMonth}月` : ""}の受注データがありません
            </div>
          )}
        </div>

        {/* 契約一覧テーブル */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <h2 className="section-title">
              {selectedYear ? `${selectedYear}年度` : "全年度"}{selectedMonth ? `${selectedMonth}月` : ""} 契約一覧
            </h2>
            {selectedMinistry && (
              <span className="badge bg-primary-50 text-primary-700">
                {selectedMinistry.name}
              </span>
            )}
            {selectedBidType && (
              <span className="badge bg-purple-50 text-purple-700">
                {selectedBidType.name}
              </span>
            )}
            {contracts && (
              <span className="text-sm text-slate-500">
                {contracts.count.toLocaleString()}件
              </span>
            )}
          </div>

          {contractsLoading && (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary-600 border-t-transparent" />
            </div>
          )}

          {!contractsLoading && contracts && contracts.results.length > 0 && (
            <>
              <ContractTable contracts={contracts.results} formatAmount={formatAmount} />

              {/* ページネーション */}
              {contracts.total_pages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6">
                  <button
                    onClick={() => setContractPage((p) => Math.max(1, p - 1))}
                    disabled={contractPage === 1}
                    className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    前へ
                  </button>
                  <span className="text-sm text-slate-600 px-3">
                    {contractPage} / {contracts.total_pages}
                  </span>
                  <button
                    onClick={() => setContractPage((p) => Math.min(contracts.total_pages, p + 1))}
                    disabled={contractPage === contracts.total_pages}
                    className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    次へ
                  </button>
                </div>
              )}
            </>
          )}

          {!contractsLoading && (!contracts || contracts.results.length === 0) && (
            <div className="flex items-center justify-center h-64 text-slate-500">
              {selectedYear ? `${selectedYear}年度` : "全年度"}{selectedMonth ? `${selectedMonth}月` : ""}の契約データがありません
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 mt-8 bg-white">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <p className="text-sm text-slate-500 text-center">
            データソース: 調達ポータル（政府調達情報）
          </p>
        </div>
      </footer>
    </div>
  );
}
