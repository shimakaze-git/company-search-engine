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
    total_contracts: int = 0
    total_amount: int = 0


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
