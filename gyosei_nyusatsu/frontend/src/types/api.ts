/** API レスポンス型定義 */

// ========== Ministry ==========

export interface Ministry {
  id: string;
  code: string;
  name: string;
  parent_id: string | null;
}

export interface MinistryWithChildren extends Ministry {
  children: Ministry[];
}

// ========== Company ==========

export interface Company {
  id: string;
  corporate_number: string;
  name: string;
  address: string | null;
  capital: number | null;
}

export interface CompanyDetail extends Company {
  // 全契約
  total_contracts: number;
  total_amount: number;
  // 売上（国の支出 = 企業の収入）
  revenue_contracts: number;
  revenue_amount: number;
  // 支出（国の収入 = 企業の支出、最高価格入札など）
  expense_contracts: number;
  expense_amount: number;
}

// ========== Contract ==========

export interface ContractMinistry {
  id: string;
  name: string;
}

export interface ContractCompany {
  id: string;
  corporate_number: string;
  name: string;
}

export interface ContractBidType {
  id: string;
  name: string;
}

export interface Contract {
  id: string;
  source_id: string;
  title: string;
  ministry: ContractMinistry;
  company: ContractCompany;
  bid_type: ContractBidType;
  amount: number;
  expected_price: number | null;
  contract_date: string;
  fiscal_year: number;
  is_revenue: boolean; // true: 国の収入（企業の支払い）
}

// ========== Sankey ==========

export interface SankeyNode {
  id: string;
  name: string;
  type: "ministry" | "company";
}

export interface SankeyLink {
  source: string;
  target: string;
  value: number;
}

export interface SankeyData {
  nodes: SankeyNode[];
  links: SankeyLink[];
}

// 階層サンキー用
export interface HierarchicalSankeyNode {
  id: string;
  name: string;
  type: "ministry" | "company";
  level: number; // 0: トップレベル省庁, 1: 子省庁, 2: 孫省庁, 99: 企業
  parent_id: string | null;
}

export interface HierarchicalSankeyData {
  nodes: HierarchicalSankeyNode[];
  links: SankeyLink[];
}

// ========== Stats ==========

export interface YearStats {
  year: number;
  contract_count: number;
  total_amount: number;
}

export interface Stats {
  total_contracts: number;
  total_amount: number;
  total_companies: number;
  total_ministries: number;
  available_years: YearStats[];
}

// ========== Pagination ==========

export interface PaginatedResponse<T> {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: T[];
}

// ========== Company Summary ==========

export interface YearlySummary {
  fiscal_year: number;
  total_amount: number;
  contract_count: number;
}

export interface MonthlySummary extends YearlySummary {
  month: number;
}

export interface CompanySummary {
  company_id: string;
  company_name: string;
  summaries: YearlySummary[] | MonthlySummary[];
  total_amount: number;
  total_contracts: number;
}

// ========== Company Ranking ==========

export interface CompanyRankingItem {
  rank: number;
  company_id: string;
  company_name: string;
  corporate_number: string;
  total_amount: number;
  contract_count: number;
}

export interface CompanyRanking {
  year: number;
  results: CompanyRankingItem[];
}

// ========== Company Sankey ==========

export interface CompanySankeyData {
  company_id: string;
  company_name: string;
  year: number | null;
  month: number | null;
  nodes: SankeyNode[];
  links: SankeyLink[];
}

// ========== Ministry Detail ==========

export interface MinistryDetail {
  id: string;
  code: string;
  name: string;
  parent_id: string | null;
  total_contracts: number;
  total_amount: number;
}

export interface MinistrySankeyData {
  ministry_id: string;
  ministry_name: string;
  year: number;
  month: number | null;
  bid_type_id: string | null;
  nodes: SankeyNode[];
  links: SankeyLink[];
}

export interface BidTypeStats {
  bid_type_id: string;
  bid_type_name: string;
  contract_count: number;
  total_amount: number;
  percentage: number;
}

export interface MinistryStats {
  ministry_id: string;
  ministry_name: string;
  year: number;
  month: number | null;
  total_contracts: number;
  total_amount: number;
  bid_type_stats: BidTypeStats[];
}

// ========== Bid Type Analysis ==========

export interface BidType {
  id: string;
  code: string;
  name: string;
}

export interface BidTypeOverview {
  bid_type_id: string;
  bid_type_name: string;
  contract_count: number;
  total_amount: number;
  percentage: number;
}

export interface BidTypeAnalysis {
  year: number;
  total_contracts: number;
  total_amount: number;
  bid_types: BidTypeOverview[];
}

export interface MinistryBidTypeRankingItem {
  rank: number;
  ministry_id: string;
  ministry_name: string;
  contract_count: number;
  total_amount: number;
  percentage: number;
}

export interface MinistryBidTypeRanking {
  year: number;
  bid_type_id: string;
  bid_type_name: string;
  results: MinistryBidTypeRankingItem[];
}

export interface CompanyBidTypeRankingItem {
  rank: number;
  company_id: string;
  company_name: string;
  corporate_number: string;
  contract_count: number;
  total_amount: number;
}

export interface CompanyBidTypeRanking {
  year: number;
  bid_type_id: string;
  bid_type_name: string;
  results: CompanyBidTypeRankingItem[];
}

export interface BidTypeSankeyData {
  year: number;
  bid_type_id: string | null;
  bid_type_name: string | null;
  nodes: SankeyNode[];
  links: SankeyLink[];
}

export interface BidTypeTotalAnalysis {
  total_contracts: number;
  total_amount: number;
  bid_types: BidTypeOverview[];
}

export interface CompanyBidTypeTotalRanking {
  bid_type_id: string;
  bid_type_name: string;
  results: CompanyBidTypeRankingItem[];
}

export interface MinistryBidTypeTotalRanking {
  bid_type_id: string;
  bid_type_name: string;
  results: MinistryBidTypeRankingItem[];
}

// ========== Company List ==========

export interface CompanyListItem {
  rank: number;
  company_id: string;
  company_name: string;
  corporate_number: string;
  total_amount: number;
  contract_count: number;
}

export interface CompanyListResponse {
  year: number | null;
  sort_by: string;
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: CompanyListItem[];
}

// ========== Ministry List ==========

export interface MinistryListItem {
  rank: number;
  ministry_id: string;
  ministry_name: string;
  ministry_code: string;
  parent_ministry_name: string | null;
  total_amount: number;
  contract_count: number;
}

export interface MinistryListResponse {
  year: number | null;
  sort_by: string;
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: MinistryListItem[];
}
