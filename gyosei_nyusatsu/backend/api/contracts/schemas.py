"""Pydantic schemas for Django Ninja API."""

from datetime import date, datetime
from typing import Optional
from uuid import UUID

from ninja import Schema


# ========== Ministry Schemas ==========


class MinistrySchema(Schema):
    """府省レスポンス."""

    id: UUID
    code: str
    name: str
    parent_id: Optional[UUID] = None


class MinistryWithChildrenSchema(Schema):
    """府省レスポンス（子要素含む）."""

    id: UUID
    code: str
    name: str
    parent_id: Optional[UUID] = None
    children: list["MinistrySchema"] = []


# ========== BidType Schemas ==========


class BidTypeSchema(Schema):
    """入札方式レスポンス."""

    id: UUID
    code: str
    name: str


# ========== Company Schemas ==========


class CompanySchema(Schema):
    """企業レスポンス."""

    id: UUID
    corporate_number: str
    name: str
    address: Optional[str] = None
    capital: Optional[int] = None


class CompanyDetailSchema(Schema):
    """企業詳細レスポンス."""

    id: UUID
    corporate_number: str
    name: str
    address: Optional[str] = None
    capital: Optional[int] = None
    # 全契約
    total_contracts: int = 0
    total_amount: int = 0
    # 売上（国の支出 = 企業の収入）
    revenue_contracts: int = 0
    revenue_amount: int = 0
    # 支出（国の収入 = 企業の支出、最高価格入札など）
    expense_contracts: int = 0
    expense_amount: int = 0


# ========== Contract Schemas ==========


class ContractMinistrySchema(Schema):
    """契約内の府省情報."""

    id: UUID
    name: str


class ContractBidTypeSchema(Schema):
    """契約内の入札方式情報."""

    id: UUID
    name: str


class ContractCompanySchema(Schema):
    """契約内の企業情報."""

    id: UUID
    corporate_number: str
    name: str


class ContractSchema(Schema):
    """契約レスポンス."""

    id: UUID
    source_id: str
    title: str
    ministry: ContractMinistrySchema
    company: ContractCompanySchema
    bid_type: ContractBidTypeSchema
    amount: int
    expected_price: Optional[int] = None
    contract_date: date
    fiscal_year: int
    is_revenue: bool = False  # True: 国の収入（企業の支払い）


# ========== Sankey Schemas ==========


class SankeyNodeSchema(Schema):
    """サンキーダイアグラム用ノード."""

    id: str
    name: str
    type: str  # "ministry" or "company"


class SankeyLinkSchema(Schema):
    """サンキーダイアグラム用リンク."""

    source: str
    target: str
    value: int


class SankeyResponseSchema(Schema):
    """サンキーダイアグラムレスポンス."""

    nodes: list[SankeyNodeSchema]
    links: list[SankeyLinkSchema]


# 階層サンキー用スキーマ
class HierarchicalSankeyNodeSchema(Schema):
    """階層サンキーダイアグラム用ノード."""

    id: str
    name: str
    type: str  # "ministry" or "company"
    level: int = 0  # 0: トップレベル省庁, 1: 子省庁, 2: 孫省庁, 99: 企業
    parent_id: Optional[str] = None  # 親省庁のnode id


class HierarchicalSankeyResponseSchema(Schema):
    """階層サンキーダイアグラムレスポンス."""

    nodes: list[HierarchicalSankeyNodeSchema]
    links: list[SankeyLinkSchema]


# ========== Pagination Schemas ==========


class PaginatedResponseSchema(Schema):
    """ページネーションレスポンス."""

    count: int
    page: int
    page_size: int
    total_pages: int


class CompanyListResponseSchema(PaginatedResponseSchema):
    """企業一覧レスポンス."""

    results: list[CompanySchema]


class ContractListResponseSchema(PaginatedResponseSchema):
    """契約一覧レスポンス."""

    results: list[ContractSchema]


# ========== Company Summary Schemas ==========


class CompanyYearlySummarySchema(Schema):
    """企業の年度別集計."""

    fiscal_year: int
    total_amount: int
    contract_count: int


class CompanyMonthlySummarySchema(Schema):
    """企業の月別集計."""

    fiscal_year: int
    month: int
    total_amount: int
    contract_count: int


class CompanySummaryResponseSchema(Schema):
    """企業集計レスポンス."""

    company_id: UUID
    company_name: str
    # 年度のみ指定 → 年度の集計
    # 年度+月指定 → その月の集計
    # 指定なし → 全年度の集計一覧
    summaries: list[CompanyYearlySummarySchema] | list[CompanyMonthlySummarySchema]
    total_amount: int
    total_contracts: int


# ========== Stats Schemas ==========


class YearSchema(Schema):
    """年度."""

    year: int
    contract_count: int
    total_amount: int


class StatsResponseSchema(Schema):
    """統計レスポンス."""

    total_contracts: int
    total_amount: int
    total_companies: int
    total_ministries: int
    available_years: list[YearSchema]


# ========== Company Ranking Schemas ==========


class CompanyRankingItemSchema(Schema):
    """企業ランキング項目."""

    rank: int
    company_id: UUID
    company_name: str
    corporate_number: str
    total_amount: int
    contract_count: int


class CompanyRankingResponseSchema(Schema):
    """企業ランキングレスポンス."""

    year: int
    results: list[CompanyRankingItemSchema]


# ========== Company Sankey Schemas ==========


class CompanySankeyResponseSchema(Schema):
    """企業別サンキーダイアグラムレスポンス."""

    company_id: UUID
    company_name: str
    year: Optional[int] = None
    month: Optional[int] = None
    nodes: list[SankeyNodeSchema]
    links: list[SankeyLinkSchema]


# ========== Ministry Detail Schemas ==========


class MinistryDetailSchema(Schema):
    """省庁詳細レスポンス."""

    id: UUID
    code: str
    name: str
    parent_id: Optional[UUID] = None
    total_contracts: int = 0
    total_amount: int = 0


class MinistrySankeyResponseSchema(Schema):
    """省庁別サンキーダイアグラムレスポンス."""

    ministry_id: UUID
    ministry_name: str
    year: int
    month: Optional[int] = None
    bid_type_id: Optional[UUID] = None
    nodes: list[SankeyNodeSchema]
    links: list[SankeyLinkSchema]


class BidTypeStatsSchema(Schema):
    """入札方式別統計."""

    bid_type_id: UUID
    bid_type_name: str
    contract_count: int
    total_amount: int
    percentage: float  # 金額ベースの割合


class MinistryStatsResponseSchema(Schema):
    """省庁統計レスポンス."""

    ministry_id: UUID
    ministry_name: str
    year: int
    month: Optional[int] = None
    total_contracts: int
    total_amount: int
    bid_type_stats: list[BidTypeStatsSchema]


# ========== Bid Type Analysis Schemas ==========


class BidTypeOverviewSchema(Schema):
    """入札方式概要."""

    bid_type_id: UUID
    bid_type_name: str
    contract_count: int
    total_amount: int
    percentage: float  # 金額ベースの割合


class BidTypeAnalysisResponseSchema(Schema):
    """入札方式分析レスポンス."""

    year: int
    total_contracts: int
    total_amount: int
    bid_types: list[BidTypeOverviewSchema]


class MinistryBidTypeRankingItemSchema(Schema):
    """省庁別入札方式ランキング項目."""

    rank: int
    ministry_id: UUID
    ministry_name: str
    contract_count: int
    total_amount: int
    percentage: float  # その省庁における該当入札方式の割合


class MinistryBidTypeRankingResponseSchema(Schema):
    """省庁別入札方式ランキングレスポンス."""

    year: int
    bid_type_id: UUID
    bid_type_name: str
    results: list[MinistryBidTypeRankingItemSchema]


class CompanyBidTypeRankingItemSchema(Schema):
    """企業別入札方式ランキング項目."""

    rank: int
    company_id: UUID
    company_name: str
    corporate_number: str
    contract_count: int
    total_amount: int


class CompanyBidTypeRankingResponseSchema(Schema):
    """企業別入札方式ランキングレスポンス."""

    year: int
    bid_type_id: UUID
    bid_type_name: str
    results: list[CompanyBidTypeRankingItemSchema]


class BidTypeSankeyResponseSchema(Schema):
    """入札方式サンキーダイアグラムレスポンス."""

    year: int
    bid_type_id: Optional[UUID] = None
    bid_type_name: Optional[str] = None
    nodes: list[SankeyNodeSchema]
    links: list[SankeyLinkSchema]


class BidTypeTotalAnalysisResponseSchema(Schema):
    """入札方式全年度累計分析レスポンス."""

    total_contracts: int
    total_amount: int
    bid_types: list[BidTypeOverviewSchema]


class CompanyBidTypeTotalRankingResponseSchema(Schema):
    """企業別入札方式ランキングレスポンス（全年度累計）."""

    bid_type_id: UUID
    bid_type_name: str
    results: list[CompanyBidTypeRankingItemSchema]


class MinistryBidTypeTotalRankingResponseSchema(Schema):
    """省庁別入札方式ランキングレスポンス（全年度累計）."""

    bid_type_id: UUID
    bid_type_name: str
    results: list[MinistryBidTypeRankingItemSchema]


# ========== Company List Schemas ==========


class CompanyListItemSchema(Schema):
    """企業一覧項目."""

    rank: int
    company_id: UUID
    company_name: str
    corporate_number: str
    total_amount: int
    contract_count: int


class CompanyListPaginatedResponseSchema(Schema):
    """企業一覧レスポンス（ページネーション付き）."""

    year: Optional[int] = None
    sort_by: str
    count: int
    page: int
    page_size: int
    total_pages: int
    results: list[CompanyListItemSchema]


# ========== Ministry List Schemas ==========


class MinistryListItemSchema(Schema):
    """省庁一覧項目."""

    rank: int
    ministry_id: UUID
    ministry_name: str
    ministry_code: str
    parent_ministry_name: Optional[str] = None
    total_amount: int
    contract_count: int


class MinistryListPaginatedResponseSchema(Schema):
    """省庁一覧レスポンス（ページネーション付き）."""

    year: Optional[int] = None
    sort_by: str
    count: int
    page: int
    page_size: int
    total_pages: int
    results: list[MinistryListItemSchema]
