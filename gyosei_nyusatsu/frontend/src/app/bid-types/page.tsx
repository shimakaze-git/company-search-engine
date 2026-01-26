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
  // ========== 一般競争入札 ==========
  "一般競争入札（税込）": {
    shortDesc: "誰でも参加OK。最も公平な方式",
    fullDesc: "「うちも手を挙げたい！」という会社なら誰でも参加できる、最もオープンな入札方式です。\n\n【仕組み】\n条件を満たせばどの会社でも参加でき、一番安い価格を出した会社が仕事を取れます。\n\n【メリット】\n・多くの会社が競争するので、税金の無駄遣いを防ぎやすい\n・特定の会社だけが有利になりにくい\n\n【こんな時に使う】\n道路工事、備品購入、システム開発など、多くの公共事業で基本となる方式です。",
  },
  "一般競争入札（税抜）": {
    shortDesc: "誰でも参加OK。最も公平な方式",
    fullDesc: "「うちも手を挙げたい！」という会社なら誰でも参加できる、最もオープンな入札方式です。\n\n【仕組み】\n条件を満たせばどの会社でも参加でき、一番安い価格を出した会社が仕事を取れます。\n\n【メリット】\n・多くの会社が競争するので、税金の無駄遣いを防ぎやすい\n・特定の会社だけが有利になりにくい\n\n【こんな時に使う】\n道路工事、備品購入、システム開発など、多くの公共事業で基本となる方式です。",
  },
  "一般競争入札・最高価格（税込）": {
    shortDesc: "国が「売る」側の入札。企業がお金を払う",
    fullDesc: "他の入札方式とは逆で、国が「売る」側になる入札です。企業や個人が買い手となり、一番高い値段をつけた人が買えます。\n\n【仕組み】\n国が売りたいもの（土地、建物、不用品など）に対して、買いたい人が価格を提示。最高額を出した人が購入できます。\n\n【こんな時に使う】\n・国有地や建物の売却\n・国有財産の貸し出し（賃貸借）\n・不用品の売り払い\n\n【このサイトでの見方】\n⚠️ 他の入札方式は「国の支出（税金の使い道）」ですが、この方式は「国の収入（売上）」です。金額の意味が逆になる点にご注意ください。",
  },
  "一般競争入札・最高価格（税抜）": {
    shortDesc: "国が「売る」側の入札。企業がお金を払う",
    fullDesc: "他の入札方式とは逆で、国が「売る」側になる入札です。企業や個人が買い手となり、一番高い値段をつけた人が買えます。\n\n【仕組み】\n国が売りたいもの（土地、建物、不用品など）に対して、買いたい人が価格を提示。最高額を出した人が購入できます。\n\n【こんな時に使う】\n・国有地や建物の売却\n・国有財産の貸し出し（賃貸借）\n・不用品の売り払い\n\n【このサイトでの見方】\n⚠️ 他の入札方式は「国の支出（税金の使い道）」ですが、この方式は「国の収入（売上）」です。金額の意味が逆になる点にご注意ください。",
  },

  // ========== 指名競争入札 ==========
  "指名競争入札（税込）": {
    shortDesc: "役所が選んだ会社だけで競争",
    fullDesc: "役所が「この会社なら信頼できる」と判断した会社だけを選んで、その中で競争させる方式です。\n\n【仕組み】\n役所があらかじめ数社を指名し、その会社だけが入札に参加できます。\n\n【メリット】\n・実績のある会社に絞れるので、質の悪い業者を避けやすい\n・手続きが比較的早い\n\n【注意点】\n参加できる会社が限られるため、「なぜその会社を選んだの？」という疑問が生まれやすく、一般競争入札より公平性は低くなります。",
  },
  "指名競争入札（税抜）": {
    shortDesc: "役所が選んだ会社だけで競争",
    fullDesc: "役所が「この会社なら信頼できる」と判断した会社だけを選んで、その中で競争させる方式です。\n\n【仕組み】\n役所があらかじめ数社を指名し、その会社だけが入札に参加できます。\n\n【メリット】\n・実績のある会社に絞れるので、質の悪い業者を避けやすい\n・手続きが比較的早い\n\n【注意点】\n参加できる会社が限られるため、「なぜその会社を選んだの？」という疑問が生まれやすく、一般競争入札より公平性は低くなります。",
  },
  "指名競争入札・最高価格（税込）": {
    shortDesc: "指名された会社間で、最高額を競う",
    fullDesc: "指名された会社の中で、一番高い価格を提示した会社が落札する方式です。国が「売る」側になります。\n\n【仕組み】\n役所が指名した会社だけが参加し、その中で最高額を出した会社が購入・契約できます。\n\n【こんな時に使う】\n・国有財産の売却で、信頼できる買い手に限定したい場合\n・特定の条件を満たす会社のみに売りたい場合\n\n【このサイトでの見方】\n⚠️ この方式は「国の収入（売上）」です。他の入札方式（国の支出）とは金額の意味が逆になります。",
  },
  "指名競争入札・最高価格（税抜）": {
    shortDesc: "指名された会社間で、最高額を競う",
    fullDesc: "指名された会社の中で、一番高い価格を提示した会社が落札する方式です。国が「売る」側になります。\n\n【仕組み】\n役所が指名した会社だけが参加し、その中で最高額を出した会社が購入・契約できます。\n\n【こんな時に使う】\n・国有財産の売却で、信頼できる買い手に限定したい場合\n・特定の条件を満たす会社のみに売りたい場合\n\n【このサイトでの見方】\n⚠️ この方式は「国の収入（売上）」です。他の入札方式（国の支出）とは金額の意味が逆になります。",
  },

  // ========== 随意契約 ==========
  "随意契約（特定業者を選定）": {
    shortDesc: "競争なしで特定の1社と直接契約",
    fullDesc: "入札（競争）をせずに、役所が「この会社にお願いしたい」と決めて直接契約する方式です。\n\n【仕組み】\n競争なしで特定の1社と契約します。本来は例外的な方法です。\n\n【使える場面（法律で限定）】\n・災害など緊急時で競争している時間がない\n・その会社しか作れない特殊な製品\n・少額の契約（例：160万円以下の物品購入）\n\n【注意点】\n競争がないため価格が高くなりやすく、特定の会社との癒着が疑われやすい方式です。本当に随意契約が必要だったのか、チェックが重要です。",
  },
  "随意契約（公募、掲示により業者を選定）": {
    shortDesc: "応募を募って、提案内容で選ぶ",
    fullDesc: "「こんな仕事があります」と広く募集をかけ、応募してきた会社の中から提案内容を見て選ぶ方式です。\n\n【仕組み】\n価格だけでなく、「どんなやり方で仕事をするか」という提案内容も評価して決めます。\n\n【メリット】\n・安いだけでなく、質の高い提案を選べる\n・広告やイベントなど、創造性が求められる仕事に向いている\n\n【こんな時に使う】\nコンサルティング、広報事業、調査研究など、「いくらでやるか」より「どうやるか」が大事な仕事で使われます。",
  },
  "不落随意契約（税込）": {
    shortDesc: "入札が不成立で、交渉に切り替え",
    fullDesc: "入札を行ったけれど落札者が決まらなかった（不落）場合に、入札参加者と直接交渉して契約する方式です。\n\n【仕組み】\n入札したが、予定価格を下回る（または上回る）応札がなく不成立になった後、入札参加者と交渉して契約を結びます。\n\n【こんな時に発生】\n・全ての応札が予定価格オーバーだった\n・参加者がいなかった（不調）\n・条件が厳しすぎて誰も応札しなかった\n\n【注意点】\n本来は競争入札が原則なので、「なぜ入札が不成立になったのか」「交渉の結果は妥当か」の検証が必要です。",
  },
  "不落随意契約（税抜）": {
    shortDesc: "入札が不成立で、交渉に切り替え",
    fullDesc: "入札を行ったけれど落札者が決まらなかった（不落）場合に、入札参加者と直接交渉して契約する方式です。\n\n【仕組み】\n入札したが、予定価格を下回る（または上回る）応札がなく不成立になった後、入札参加者と交渉して契約を結びます。\n\n【こんな時に発生】\n・全ての応札が予定価格オーバーだった\n・参加者がいなかった（不調）\n・条件が厳しすぎて誰も応札しなかった\n\n【注意点】\n本来は競争入札が原則なので、「なぜ入札が不成立になったのか」「交渉の結果は妥当か」の検証が必要です。",
  },

  // ========== 公募・企画競争 ==========
  "公募": {
    shortDesc: "広く募集して、価格以外も評価",
    fullDesc: "「この仕事をやりたい会社は応募してください」と広く呼びかけ、応募者の中からベストな会社を選ぶ方式です。\n\n【仕組み】\n価格だけでなく、会社の実績や技術力、提案内容なども総合的に評価します。\n\n【メリット】\n・単純に「安ければいい」ではなく、質も重視できる\n・一般競争入札より柔軟に評価できる\n\n【こんな時に使う】\n企画・デザイン、システム設計、研究調査など、専門性や創造性が必要な仕事に向いています。",
  },
  "企画競争・公募": {
    shortDesc: "アイデアやプランで競う方式",
    fullDesc: "複数の会社に「こんなふうにやります」という企画書を出してもらい、一番良い提案をした会社と契約する方式です。「プロポーザル方式」とも呼ばれます。\n\n【仕組み】\n価格だけでなく、アイデアの良さ、実現できそうか、会社の実績などを点数化して評価します。\n\n【メリット】\n・「安かろう悪かろう」を避けられる\n・革新的なアイデアを取り入れやすい\n\n【こんな時に使う】\n建築設計、システム開発、広告制作、コンサルティングなど、「どうやるか」が重要な仕事で多く使われます。",
  },
};

// デフォルトの説明（マッチしない場合用）
const defaultBidTypeInfo: BidTypeInfo = {
  shortDesc: "国や自治体が業者を選ぶ方式の一つ",
  fullDesc: "国や地方自治体が、仕事を依頼する会社を選ぶときの方式です。\n\n税金を使って行う公共事業では、どの会社に仕事を頼むかを公平に決めるルールがあります。この入札方式もその一つです。\n\n詳しい内容は、調達ポータル（政府の公式サイト）や各省庁の調達情報をご確認ください。",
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
  // 特定のキーワードで判定（順序が重要：より具体的な条件を先に）

  // 一般競争入札
  if (bidTypeName.includes("一般競争") && bidTypeName.includes("最高価格")) {
    return bidTypeDescriptions["一般競争入札・最高価格（税込）"];
  }
  if (bidTypeName.includes("一般競争")) {
    return bidTypeDescriptions["一般競争入札（税込）"];
  }

  // 指名競争入札
  if (bidTypeName.includes("指名競争") && bidTypeName.includes("最高価格")) {
    return bidTypeDescriptions["指名競争入札・最高価格（税込）"];
  }
  if (bidTypeName.includes("指名競争")) {
    return bidTypeDescriptions["指名競争入札（税込）"];
  }

  // 随意契約
  if (bidTypeName.includes("不落随意契約") || bidTypeName.includes("不落随契")) {
    return bidTypeDescriptions["不落随意契約（税込）"];
  }
  if (bidTypeName.includes("随意契約") && bidTypeName.includes("特定")) {
    return bidTypeDescriptions["随意契約（特定業者を選定）"];
  }
  if (bidTypeName.includes("随意契約") && (bidTypeName.includes("公募") || bidTypeName.includes("掲示"))) {
    return bidTypeDescriptions["随意契約（公募、掲示により業者を選定）"];
  }

  // 公募・企画競争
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
  // 最高価格（国の収入）は紫で区別
  if (bidTypeName.includes("最高価格")) {
    return "bg-purple-500";
  }
  // 一般競争入札（最も公平）
  if (bidTypeName.includes("一般競争")) {
    return "bg-green-500";
  }
  // 指名競争入札
  if (bidTypeName.includes("指名競争")) {
    return "bg-yellow-500";
  }
  // 公募・企画競争
  if (bidTypeName.includes("公募") || bidTypeName.includes("企画競争")) {
    return "bg-blue-500";
  }
  // 不落随意契約
  if (bidTypeName.includes("不落随意契約") || bidTypeName.includes("不落随契")) {
    return "bg-orange-500";
  }
  // 随意契約（特定業者）- 最も要注意
  if (bidTypeName.includes("随意契約") && bidTypeName.includes("特定")) {
    return "bg-red-500";
  }
  // その他の随意契約
  if (bidTypeName.includes("随意契約")) {
    return "bg-red-400";
  }
  return "bg-gray-500";
}

function getBidTypeBgColor(bidTypeName: string): string {
  if (bidTypeName.includes("最高価格")) {
    return "bg-purple-100";
  }
  if (bidTypeName.includes("一般競争")) {
    return "bg-green-100";
  }
  if (bidTypeName.includes("指名競争")) {
    return "bg-yellow-100";
  }
  if (bidTypeName.includes("公募") || bidTypeName.includes("企画競争")) {
    return "bg-blue-100";
  }
  if (bidTypeName.includes("不落随意契約") || bidTypeName.includes("不落随契")) {
    return "bg-orange-100";
  }
  if (bidTypeName.includes("随意契約")) {
    return "bg-red-100";
  }
  return "bg-gray-100";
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
                <div className="text-xs text-gray-500 mb-2">凡例（色の意味）</div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-green-500 rounded" />
                    <span className="text-gray-700">一般競争入札</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-blue-500 rounded" />
                    <span className="text-gray-700">公募・企画競争</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-yellow-500 rounded" />
                    <span className="text-gray-700">指名競争入札</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-orange-500 rounded" />
                    <span className="text-gray-700">不落随意契約</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-red-500 rounded" />
                    <span className="text-gray-700">随意契約</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-purple-500 rounded" />
                    <span className="text-gray-700">最高価格（国の収入）</span>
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
                <div className="text-xs text-gray-500 mb-2">凡例（色の意味）</div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-green-500 rounded" />
                    <span className="text-gray-700">一般競争入札</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-blue-500 rounded" />
                    <span className="text-gray-700">公募・企画競争</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-yellow-500 rounded" />
                    <span className="text-gray-700">指名競争入札</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-orange-500 rounded" />
                    <span className="text-gray-700">不落随意契約</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-red-500 rounded" />
                    <span className="text-gray-700">随意契約</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-purple-500 rounded" />
                    <span className="text-gray-700">最高価格（国の収入）</span>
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
              <div className="space-y-4">
                <div className="bg-blue-50 rounded-lg p-3">
                  <p className="text-sm text-blue-800 font-medium">
                    {modalBidType.info.shortDesc}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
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
