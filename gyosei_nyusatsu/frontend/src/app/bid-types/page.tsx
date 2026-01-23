"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import SankeyDiagram from "@/components/SankeyDiagram";
import ContractTable from "@/components/ContractTable";
import {
  getBidTypeAnalysis,
  getBidTypeTotalAnalysis,
  getBidTypeSankey,
  getMinistryBidTypeRanking,
  getCompanyBidTypeRanking,
  getCompanyBidTypeTotalRanking,
  getMinistryBidTypeTotalRanking,
  getBidTypeContracts,
  getYears,
} from "@/lib/api";
import type {
  BidTypeAnalysis,
  BidTypeTotalAnalysis,
  BidTypeSankeyData,
  MinistryBidTypeRanking,
  MinistryBidTypeTotalRanking,
  CompanyBidTypeRanking,
  CompanyBidTypeTotalRanking,
  Contract,
  SankeyNode,
} from "@/types/api";

// 現在の年度を取得（4月始まり）
function getCurrentFiscalYear(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return month >= 4 ? year : year - 1;
}

// 入札方式の説明データ
interface BidTypeInfo {
  shortDesc: string;  // 1行説明（常時表示）
  fullDesc: string;   // 詳細説明（モーダル用）
}

const bidTypeDescriptions: Record<string, BidTypeInfo> = {
  "一般競争入札（税込）": {
    shortDesc: "最も公平性が高い入札方式。広く参加者を募る",
    fullDesc: "国や地方公共団体が契約を締結する際、広く一般に入札参加の機会を与え、最も有利な条件を提示した者と契約する方式。参加資格を満たせば誰でも入札に参加でき、競争原理により公正な価格形成が期待できる。公共調達の原則的な契約方式。",
  },
  "一般競争入札（税抜）": {
    shortDesc: "最も公平性が高い入札方式。広く参加者を募る",
    fullDesc: "国や地方公共団体が契約を締結する際、広く一般に入札参加の機会を与え、最も有利な条件を提示した者と契約する方式。参加資格を満たせば誰でも入札に参加でき、競争原理により公正な価格形成が期待できる。公共調達の原則的な契約方式。",
  },
  "指名競争入札（税込）": {
    shortDesc: "発注者が指名した業者のみが参加する入札",
    fullDesc: "発注者が信用・技術などを考慮し、特定の資格を有する者を指名して競争させる方式。一般競争に比べて参加者が限定されるため、信頼できる業者と契約しやすいが、競争性は低下する。契約金額や契約の性質によって使い分けられる。",
  },
  "指名競争入札（税抜）": {
    shortDesc: "発注者が指名した業者のみが参加する入札",
    fullDesc: "発注者が信用・技術などを考慮し、特定の資格を有する者を指名して競争させる方式。一般競争に比べて参加者が限定されるため、信頼できる業者と契約しやすいが、競争性は低下する。契約金額や契約の性質によって使い分けられる。",
  },
  "随意契約（特定業者を選定）": {
    shortDesc: "競争入札なしで特定の業者と直接契約",
    fullDesc: "競争入札によらず、発注者が任意に特定の相手方を選定して契約する方式。緊急性が高い場合、競争に付すことが不利な場合、契約の性質上競争を許さない場合などに限って認められる。公平性・透明性の観点から、適用には厳格な要件がある。",
  },
  "随意契約（公募、掲示により業者を選定）": {
    shortDesc: "公募により応募者から業者を選定する随意契約",
    fullDesc: "随意契約の一種だが、公募や掲示によって広く参加者を募り、その中から契約相手を選定する方式。企画競争（プロポーザル）方式などが該当する。価格だけでなく技術力や提案内容を総合的に評価できるため、複雑な案件に適している。",
  },
  "公募": {
    shortDesc: "広く公募により参加者を募る方式",
    fullDesc: "広く一般に参加の機会を公開し、応募者の中から最適な契約相手を選定する方式。企画提案の内容、技術力、実績などを総合的に評価する。価格のみで決まる競争入札とは異なり、質の高いサービスや創造的な提案を求める場合に用いられる。",
  },
  "企画競争・公募": {
    shortDesc: "企画提案の内容で業者を選定する方式",
    fullDesc: "複数の事業者から企画提案を受け、価格だけでなく技術力や創造性、実現可能性などを総合的に評価して契約相手を決定する方式（プロポーザル方式）。コンサルティングや設計業務など、単純な価格競争にそぐわない案件に適している。",
  },
};

// デフォルトの説明（マッチしない場合用）
const defaultBidTypeInfo: BidTypeInfo = {
  shortDesc: "政府調達における入札・契約方式の一つ",
  fullDesc: "公共調達において用いられる入札・契約方式です。詳細は調達ポータルや各省庁の調達情報をご確認ください。",
};

// 入札方式名から説明を取得
function getBidTypeInfo(bidTypeName: string): BidTypeInfo {
  // 完全一致を試みる
  if (bidTypeDescriptions[bidTypeName]) {
    return bidTypeDescriptions[bidTypeName];
  }
  // 部分一致を試みる
  for (const [key, value] of Object.entries(bidTypeDescriptions)) {
    if (bidTypeName.includes(key) || key.includes(bidTypeName)) {
      return value;
    }
  }
  // 特定のキーワードで判定
  if (bidTypeName.includes("一般競争")) {
    return bidTypeDescriptions["一般競争入札（税込）"];
  }
  if (bidTypeName.includes("指名競争")) {
    return bidTypeDescriptions["指名競争入札（税込）"];
  }
  if (bidTypeName.includes("随意契約") && bidTypeName.includes("特定")) {
    return bidTypeDescriptions["随意契約（特定業者を選定）"];
  }
  if (bidTypeName.includes("随意契約") && (bidTypeName.includes("公募") || bidTypeName.includes("掲示"))) {
    return bidTypeDescriptions["随意契約（公募、掲示により業者を選定）"];
  }
  if (bidTypeName.includes("企画競争") || bidTypeName.includes("プロポーザル")) {
    return bidTypeDescriptions["企画競争・公募"];
  }
  if (bidTypeName.includes("公募")) {
    return bidTypeDescriptions["公募"];
  }
  return defaultBidTypeInfo;
}

// 入札方式の色分け（公平性に基づく）
function getBidTypeColor(bidTypeName: string): string {
  if (bidTypeName.includes("一般競争")) {
    return "bg-green-500";
  } else if (bidTypeName.includes("指名競争")) {
    return "bg-yellow-500";
  } else if (bidTypeName.includes("公募")) {
    return "bg-blue-500";
  } else if (bidTypeName.includes("随意契約") && bidTypeName.includes("特定業者")) {
    return "bg-red-500";
  } else {
    return "bg-gray-500";
  }
}

function getBidTypeBgColor(bidTypeName: string): string {
  if (bidTypeName.includes("一般競争")) {
    return "bg-green-100";
  } else if (bidTypeName.includes("指名競争")) {
    return "bg-yellow-100";
  } else if (bidTypeName.includes("公募")) {
    return "bg-blue-100";
  } else if (bidTypeName.includes("随意契約") && bidTypeName.includes("特定業者")) {
    return "bg-red-100";
  } else {
    return "bg-gray-100";
  }
}

export default function BidTypeAnalysisPage() {
  const router = useRouter();

  // State
  const [selectedYear, setSelectedYear] = useState<number>(getCurrentFiscalYear());
  const [years, setYears] = useState<number[]>([]);
  const [totalAnalysis, setTotalAnalysis] = useState<BidTypeTotalAnalysis | null>(null);
  const [analysis, setAnalysis] = useState<BidTypeAnalysis | null>(null);

  // 全年度累計セクション用
  const [totalSelectedBidTypeId, setTotalSelectedBidTypeId] = useState<string | null>(null);
  const [totalSelectedBidTypeName, setTotalSelectedBidTypeName] = useState<string | null>(null);
  const [totalMinistryRanking, setTotalMinistryRanking] = useState<MinistryBidTypeTotalRanking | null>(null);
  const [totalCompanyRanking, setTotalCompanyRanking] = useState<CompanyBidTypeTotalRanking | null>(null);

  // 年度別セクション用
  const [selectedBidTypeId, setSelectedBidTypeId] = useState<string | null>(null);
  const [selectedBidTypeName, setSelectedBidTypeName] = useState<string | null>(null);
  const [ministryRanking, setMinistryRanking] = useState<MinistryBidTypeRanking | null>(null);
  const [companyRanking, setCompanyRanking] = useState<CompanyBidTypeRanking | null>(null);
  const [sankeyData, setSankeyData] = useState<BidTypeSankeyData | null>(null);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [contractsTotal, setContractsTotal] = useState(0);
  const [contractsPage, setContractsPage] = useState(1);
  const [contractsTotalPages, setContractsTotalPages] = useState(1);

  // Loading states
  const [totalAnalysisLoading, setTotalAnalysisLoading] = useState(true);
  const [totalDetailLoading, setTotalDetailLoading] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [contractsLoading, setContractsLoading] = useState(false);

  // 入札方式説明モーダル
  const [modalBidType, setModalBidType] = useState<{ name: string; info: BidTypeInfo } | null>(null);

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

  // 年度一覧を取得
  useEffect(() => {
    const loadYears = async () => {
      try {
        const data = await getYears();
        setYears(data);
      } catch {
        setYears([getCurrentFiscalYear()]);
      }
    };
    loadYears();
  }, []);

  // 全年度累計分析データを取得
  useEffect(() => {
    const loadTotalAnalysis = async () => {
      setTotalAnalysisLoading(true);
      try {
        const data = await getBidTypeTotalAnalysis();
        setTotalAnalysis(data);
      } catch (err) {
        console.error("Failed to load total bid type analysis:", err);
      } finally {
        setTotalAnalysisLoading(false);
      }
    };
    loadTotalAnalysis();
  }, []);

  // 全年度累計：入札方式選択時の詳細データ取得
  useEffect(() => {
    if (!totalSelectedBidTypeId) return;

    const loadTotalDetails = async () => {
      setTotalDetailLoading(true);
      try {
        const [ministry, company] = await Promise.all([
          getMinistryBidTypeTotalRanking(totalSelectedBidTypeId, { limit: 30 }),
          getCompanyBidTypeTotalRanking(totalSelectedBidTypeId, { limit: 50 }),
        ]);
        setTotalMinistryRanking(ministry);
        setTotalCompanyRanking(company);
      } catch (err) {
        console.error("Failed to load total bid type details:", err);
      } finally {
        setTotalDetailLoading(false);
      }
    };
    loadTotalDetails();
  }, [totalSelectedBidTypeId]);

  // 入札方式分析データを取得
  useEffect(() => {
    const loadAnalysis = async () => {
      setAnalysisLoading(true);
      try {
        const data = await getBidTypeAnalysis({ year: selectedYear });
        setAnalysis(data);
        // 選択中の入札方式があればクリア
        setSelectedBidTypeId(null);
        setSelectedBidTypeName(null);
        setSankeyData(null);
        setMinistryRanking(null);
        setCompanyRanking(null);
        setContracts([]);
      } catch (err) {
        console.error("Failed to load bid type analysis:", err);
      } finally {
        setAnalysisLoading(false);
      }
    };
    loadAnalysis();
  }, [selectedYear]);

  // 入札方式選択時の詳細データ取得
  useEffect(() => {
    if (!selectedBidTypeId) return;

    const loadDetails = async () => {
      setDetailLoading(true);
      try {
        const [ministry, company, sankey] = await Promise.all([
          getMinistryBidTypeRanking(selectedBidTypeId, { year: selectedYear, limit: 20 }),
          getCompanyBidTypeRanking(selectedBidTypeId, { year: selectedYear, limit: 20 }),
          getBidTypeSankey(selectedBidTypeId, { year: selectedYear, limit: 50 }),
        ]);
        setMinistryRanking(ministry);
        setCompanyRanking(company);
        setSankeyData(sankey);
        setContractsPage(1);
      } catch (err) {
        console.error("Failed to load bid type details:", err);
      } finally {
        setDetailLoading(false);
      }
    };
    loadDetails();
  }, [selectedBidTypeId, selectedYear]);

  // 契約一覧を取得
  useEffect(() => {
    if (!selectedBidTypeId) return;

    const loadContracts = async () => {
      setContractsLoading(true);
      try {
        const data = await getBidTypeContracts({
          bid_type_id: selectedBidTypeId,
          year: selectedYear,
          page: contractsPage,
          page_size: 20,
        });
        setContracts(data.results);
        setContractsTotal(data.count);
        setContractsTotalPages(data.total_pages);
      } catch (err) {
        console.error("Failed to load contracts:", err);
      } finally {
        setContractsLoading(false);
      }
    };
    loadContracts();
  }, [selectedBidTypeId, selectedYear, contractsPage]);

  const handleTotalBidTypeClick = (bidTypeId: string, bidTypeName: string) => {
    setTotalSelectedBidTypeId(bidTypeId);
    setTotalSelectedBidTypeName(bidTypeName);
  };

  const handleBidTypeClick = (bidTypeId: string, bidTypeName: string) => {
    setSelectedBidTypeId(bidTypeId);
    setSelectedBidTypeName(bidTypeName);
  };

  const handleSankeyNodeClick = (node: SankeyNode) => {
    if (node.type === "company") {
      const companyId = node.id.replace("company-", "");
      router.push(`/companies/${companyId}`);
    } else if (node.type === "ministry") {
      const ministryId = node.id.replace("ministry-", "");
      router.push(`/ministries/${ministryId}`);
    }
  };

  const handleCompanyClick = (companyId: string) => {
    router.push(`/companies/${companyId}`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* サブヘッダー */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
          <h2 className="text-lg font-semibold text-gray-900">入札方式分析</h2>
          <p className="text-sm text-gray-500">
            入札方式別の契約状況を分析
          </p>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        {/* 全年度累計セクション */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            全年度累計 入札方式別統計
          </h2>

          {totalAnalysisLoading && (
            <div className="flex items-center justify-center h-48">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
            </div>
          )}

          {!totalAnalysisLoading && totalAnalysis && (
            <div className="space-y-3">
              {/* 全体統計 */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4 pb-4 border-b border-gray-200">
                <div className="text-center">
                  <div className="text-sm text-gray-500">累計契約件数</div>
                  <div className="text-xl font-bold text-gray-900">
                    {totalAnalysis.total_contracts.toLocaleString()}件
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-500">累計契約金額</div>
                  <div className="text-xl font-bold text-gray-900">
                    {formatAmount(totalAnalysis.total_amount)}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-500">入札方式数</div>
                  <div className="text-xl font-bold text-gray-900">
                    {totalAnalysis.bid_types.length}種類
                  </div>
                </div>
              </div>

              {/* 入札方式一覧（累計） */}
              <p className="text-sm text-gray-500 mb-2">
                入札方式をクリックすると詳細を表示します
              </p>
              {totalAnalysis.bid_types.map((item) => {
                const isSelected = totalSelectedBidTypeId === item.bid_type_id;
                const barColor = getBidTypeColor(item.bid_type_name);
                const bgColor = getBidTypeBgColor(item.bid_type_name);
                const bidTypeInfo = getBidTypeInfo(item.bid_type_name);

                return (
                  <div
                    key={item.bid_type_id}
                    className={`p-3 rounded-lg cursor-pointer transition-all ${
                      isSelected
                        ? `${bgColor} ring-2 ring-blue-500`
                        : "hover:bg-gray-50"
                    }`}
                    onClick={() => handleTotalBidTypeClick(item.bid_type_id, item.bid_type_name)}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-gray-900">
                            {item.bid_type_name}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setModalBidType({ name: item.bid_type_name, info: bidTypeInfo });
                            }}
                            className="flex-shrink-0 w-4 h-4 rounded-full bg-gray-300 hover:bg-gray-400 text-gray-600 hover:text-gray-800 text-xs font-medium flex items-center justify-center transition-colors"
                            title="詳細を見る"
                          >
                            ?
                          </button>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {bidTypeInfo.shortDesc}
                        </p>
                      </div>
                      <span className="text-sm text-gray-600 ml-2 flex-shrink-0">
                        {item.contract_count.toLocaleString()}件 / {formatAmount(item.total_amount)}
                      </span>
                    </div>
                    <div className="relative h-6 bg-gray-200 rounded overflow-hidden">
                      <div
                        className={`absolute top-0 left-0 h-full ${barColor} transition-all`}
                        style={{ width: `${item.percentage}%` }}
                      />
                      <div className="absolute inset-0 flex items-center justify-end pr-2">
                        <span className="text-xs font-medium text-gray-700">
                          {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* 凡例 */}
              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="text-xs text-gray-500 mb-2">凡例（公平性の目安）</div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-green-500 rounded" />
                    <span className="text-gray-700">一般競争入札</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-blue-500 rounded" />
                    <span className="text-gray-700">公募型</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-yellow-500 rounded" />
                    <span className="text-gray-700">指名競争入札</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-red-500 rounded" />
                    <span className="text-gray-700">随意契約（特定業者）</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-gray-500 rounded" />
                    <span className="text-gray-700">その他</span>
                  </div>
                </div>
              </div>

              {/* 全年度累計：選択した入札方式の詳細 */}
              {totalSelectedBidTypeId && totalSelectedBidTypeName && (
                <div className="mt-6 pt-6 border-t border-gray-200">
                  <h3 className="text-md font-semibold text-gray-900 mb-4">
                    {totalSelectedBidTypeName} の詳細（全年度累計）
                  </h3>

                  {totalDetailLoading && (
                    <div className="flex items-center justify-center h-48">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
                    </div>
                  )}

                  {!totalDetailLoading && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* 省庁ランキング */}
                      <div className="bg-gray-50 rounded-lg p-4">
                        <h4 className="text-sm font-semibold text-gray-900 mb-3">
                          省庁別ランキング（発注額）
                        </h4>
                        {totalMinistryRanking && totalMinistryRanking.results.length > 0 ? (
                          <div className="space-y-2 max-h-96 overflow-y-auto">
                            {totalMinistryRanking.results.map((item) => (
                              <div
                                key={item.ministry_id}
                                className="flex items-center justify-between p-2 hover:bg-white rounded cursor-pointer"
                                onClick={() => router.push(`/ministries/${item.ministry_id}`)}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-gray-500 w-6">
                                    {item.rank}
                                  </span>
                                  <span className="text-sm text-blue-600 hover:underline">
                                    {item.ministry_name}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <div className="text-sm font-medium text-gray-900">
                                    {formatAmount(item.total_amount)}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    {item.contract_count.toLocaleString()}件
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-sm text-gray-500">データがありません</div>
                        )}
                      </div>

                      {/* 企業ランキング */}
                      <div className="bg-gray-50 rounded-lg p-4">
                        <h4 className="text-sm font-semibold text-gray-900 mb-3">
                          企業別ランキング（受注額）
                        </h4>
                        {totalCompanyRanking && totalCompanyRanking.results.length > 0 ? (
                          <div className="space-y-2 max-h-96 overflow-y-auto">
                            {totalCompanyRanking.results.map((item) => (
                              <div
                                key={item.company_id}
                                className="flex items-center justify-between p-2 hover:bg-white rounded cursor-pointer"
                                onClick={() => router.push(`/companies/${item.company_id}`)}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-gray-500 w-6">
                                    {item.rank}
                                  </span>
                                  <span className="text-sm text-blue-600 hover:underline">
                                    {item.company_name}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <div className="text-sm font-medium text-gray-900">
                                    {formatAmount(item.total_amount)}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    {item.contract_count.toLocaleString()}件
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-sm text-gray-500">データがありません</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 年度別セクション - フィルター */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-wrap gap-4 items-center">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                年度を選択して詳細を見る
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="block w-32 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
              >
                {years.map((year) => (
                  <option key={year} value={year} className="text-gray-900">
                    {year}年度
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 年度別入札方式統計 */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {selectedYear}年度 入札方式別統計
          </h2>

          {analysisLoading && (
            <div className="flex items-center justify-center h-48">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
            </div>
          )}

          {!analysisLoading && analysis && (
            <div className="space-y-3">
              {/* 全体統計 */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4 pb-4 border-b border-gray-200">
                <div className="text-center">
                  <div className="text-sm text-gray-500">総契約件数</div>
                  <div className="text-xl font-bold text-gray-900">
                    {analysis.total_contracts.toLocaleString()}件
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-500">総契約金額</div>
                  <div className="text-xl font-bold text-gray-900">
                    {formatAmount(analysis.total_amount)}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-500">入札方式数</div>
                  <div className="text-xl font-bold text-gray-900">
                    {analysis.bid_types.length}種類
                  </div>
                </div>
              </div>

              {/* 入札方式一覧 */}
              <p className="text-sm text-gray-500 mb-2">
                入札方式をクリックすると詳細を表示します
              </p>
              {analysis.bid_types.map((item) => {
                const isSelected = selectedBidTypeId === item.bid_type_id;
                const barColor = getBidTypeColor(item.bid_type_name);
                const bgColor = getBidTypeBgColor(item.bid_type_name);
                const bidTypeInfo = getBidTypeInfo(item.bid_type_name);

                return (
                  <div
                    key={item.bid_type_id}
                    className={`p-3 rounded-lg cursor-pointer transition-all ${
                      isSelected
                        ? `${bgColor} ring-2 ring-blue-500`
                        : "hover:bg-gray-50"
                    }`}
                    onClick={() => handleBidTypeClick(item.bid_type_id, item.bid_type_name)}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-gray-900">
                            {item.bid_type_name}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setModalBidType({ name: item.bid_type_name, info: bidTypeInfo });
                            }}
                            className="flex-shrink-0 w-4 h-4 rounded-full bg-gray-300 hover:bg-gray-400 text-gray-600 hover:text-gray-800 text-xs font-medium flex items-center justify-center transition-colors"
                            title="詳細を見る"
                          >
                            ?
                          </button>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {bidTypeInfo.shortDesc}
                        </p>
                      </div>
                      <span className="text-sm text-gray-600 ml-2 flex-shrink-0">
                        {item.contract_count}件 / {formatAmount(item.total_amount)}
                      </span>
                    </div>
                    <div className="relative h-6 bg-gray-200 rounded overflow-hidden">
                      <div
                        className={`absolute top-0 left-0 h-full ${barColor} transition-all`}
                        style={{ width: `${item.percentage}%` }}
                      />
                      <div className="absolute inset-0 flex items-center justify-end pr-2">
                        <span className="text-xs font-medium text-gray-700">
                          {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* 凡例 */}
              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="text-xs text-gray-500 mb-2">凡例（公平性の目安）</div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-green-500 rounded" />
                    <span className="text-gray-700">一般競争入札</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-blue-500 rounded" />
                    <span className="text-gray-700">公募型</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-yellow-500 rounded" />
                    <span className="text-gray-700">指名競争入札</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-red-500 rounded" />
                    <span className="text-gray-700">随意契約（特定業者）</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-gray-500 rounded" />
                    <span className="text-gray-700">その他</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 選択した入札方式の詳細 */}
        {selectedBidTypeId && selectedBidTypeName && (
          <>
            {/* 詳細ヘッダー */}
            <div className="bg-white rounded-lg shadow p-4 mb-6">
              <h2 className="text-lg font-semibold text-gray-900">
                {selectedBidTypeName} の詳細分析
              </h2>
            </div>

            {detailLoading && (
              <div className="bg-white rounded-lg shadow p-4 mb-6">
                <div className="flex items-center justify-center h-48">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
                </div>
              </div>
            )}

            {!detailLoading && (
              <>
                {/* 省庁・企業ランキング */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                  {/* 省庁ランキング */}
                  <div className="bg-white rounded-lg shadow p-4">
                    <h3 className="text-md font-semibold text-gray-900 mb-3">
                      省庁別ランキング（発注額）
                    </h3>
                    {ministryRanking && ministryRanking.results.length > 0 ? (
                      <div className="space-y-2 max-h-96 overflow-y-auto">
                        {ministryRanking.results.map((item) => (
                          <div
                            key={item.ministry_id}
                            className="flex items-center justify-between p-2 hover:bg-gray-50 rounded cursor-pointer"
                            onClick={() => router.push(`/ministries/${item.ministry_id}`)}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-gray-500 w-6">
                                {item.rank}
                              </span>
                              <span className="text-sm text-blue-600 hover:underline">
                                {item.ministry_name}
                              </span>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-medium text-gray-900">
                                {formatAmount(item.total_amount)}
                              </div>
                              <div className="text-xs text-gray-500">
                                {item.contract_count}件 / 全体の{item.percentage.toFixed(1)}%
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500">データがありません</div>
                    )}
                  </div>

                  {/* 企業ランキング */}
                  <div className="bg-white rounded-lg shadow p-4">
                    <h3 className="text-md font-semibold text-gray-900 mb-3">
                      企業別ランキング（受注額）
                    </h3>
                    {companyRanking && companyRanking.results.length > 0 ? (
                      <div className="space-y-2 max-h-96 overflow-y-auto">
                        {companyRanking.results.map((item) => (
                          <div
                            key={item.company_id}
                            className="flex items-center justify-between p-2 hover:bg-gray-50 rounded cursor-pointer"
                            onClick={() => router.push(`/companies/${item.company_id}`)}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-gray-500 w-6">
                                {item.rank}
                              </span>
                              <span className="text-sm text-blue-600 hover:underline">
                                {item.company_name}
                              </span>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-medium text-gray-900">
                                {formatAmount(item.total_amount)}
                              </div>
                              <div className="text-xs text-gray-500">
                                {item.contract_count}件
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500">データがありません</div>
                    )}
                  </div>
                </div>

                {/* サンキーダイアグラム */}
                {sankeyData && sankeyData.nodes.length > 0 && (
                  <div className="bg-white rounded-lg shadow p-4 mb-6">
                    <h3 className="text-md font-semibold text-gray-900 mb-3">
                      資金フロー（省庁 → 企業）
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">
                      ノードをクリックすると詳細ページへ遷移します
                    </p>
                    <SankeyDiagram
                      data={sankeyData}
                      width={1100}
                      height={600}
                      onNodeClick={handleSankeyNodeClick}
                    />
                  </div>
                )}

                {/* 契約一覧 */}
                <div className="bg-white rounded-lg shadow p-4">
                  <h3 className="text-md font-semibold text-gray-900 mb-3">
                    契約一覧（{contractsTotal.toLocaleString()}件）
                  </h3>

                  {contractsLoading && (
                    <div className="flex items-center justify-center h-48">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
                    </div>
                  )}

                  {!contractsLoading && contracts.length > 0 && (
                    <>
                      <ContractTable
                        contracts={contracts}
                        formatAmount={formatAmount}
                        showCompany={true}
                        onCompanyClick={handleCompanyClick}
                      />

                      {/* ページネーション */}
                      {contractsTotalPages > 1 && (
                        <div className="flex justify-center gap-2 mt-4">
                          <button
                            onClick={() => setContractsPage((p) => Math.max(1, p - 1))}
                            disabled={contractsPage === 1}
                            className="px-3 py-1 rounded border border-gray-300 text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 text-gray-900"
                          >
                            前へ
                          </button>
                          <span className="px-3 py-1 text-sm text-gray-700">
                            {contractsPage} / {contractsTotalPages}
                          </span>
                          <button
                            onClick={() =>
                              setContractsPage((p) => Math.min(contractsTotalPages, p + 1))
                            }
                            disabled={contractsPage === contractsTotalPages}
                            className="px-3 py-1 rounded border border-gray-300 text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 text-gray-900"
                          >
                            次へ
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {!contractsLoading && contracts.length === 0 && (
                    <div className="text-center text-gray-500 py-8">
                      契約データがありません
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </main>

      {/* 入札方式説明モーダル */}
      {modalBidType && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => setModalBidType(null)}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[80vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5">
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {modalBidType.name}
                </h3>
                <button
                  onClick={() => setModalBidType(null)}
                  className="text-gray-400 hover:text-gray-600 text-xl leading-none"
                >
                  ×
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                    概要
                  </div>
                  <p className="text-sm text-gray-700">
                    {modalBidType.info.shortDesc}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                    詳細説明
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {modalBidType.info.fullDesc}
                  </p>
                </div>
              </div>
              <div className="mt-5 pt-4 border-t border-gray-200">
                <button
                  onClick={() => setModalBidType(null)}
                  className="w-full px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-md text-sm font-medium transition-colors"
                >
                  閉じる
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
