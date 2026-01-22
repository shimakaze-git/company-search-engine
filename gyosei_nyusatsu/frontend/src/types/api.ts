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
  total_contracts: number;
  total_amount: number;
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
