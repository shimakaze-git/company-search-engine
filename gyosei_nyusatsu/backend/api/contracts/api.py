"""Django Ninja API endpoints for contracts app."""

from typing import Optional
from uuid import UUID

from django.db.models import Count, Sum
from django.shortcuts import get_object_or_404
from ninja import Query, Router

from .models import BidType, Company, Contract, Ministry, MinistryCompanySummary
from .schemas import (
    BidTypeAnalysisResponseSchema,
    BidTypeSankeyResponseSchema,
    BidTypeSchema,
    BidTypeTotalAnalysisResponseSchema,
    CompanyBidTypeRankingResponseSchema,
    CompanyBidTypeTotalRankingResponseSchema,
    CompanyDetailSchema,
    CompanyListPaginatedResponseSchema,
    CompanyListResponseSchema,
    CompanyMonthlySummarySchema,
    CompanyRankingResponseSchema,
    CompanySankeyResponseSchema,
    CompanySchema,
    CompanySummaryResponseSchema,
    CompanyYearlySummarySchema,
    ContractListResponseSchema,
    ContractSchema,
    HierarchicalSankeyNodeSchema,
    HierarchicalSankeyResponseSchema,
    MinistryBidTypeRankingResponseSchema,
    MinistryBidTypeTotalRankingResponseSchema,
    MinistryDetailSchema,
    MinistryListPaginatedResponseSchema,
    MinistrySankeyResponseSchema,
    MinistryStatsResponseSchema,
    MinistryWithChildrenSchema,
    SankeyLinkSchema,
    SankeyNodeSchema,
    SankeyResponseSchema,
    StatsResponseSchema,
    YearSchema,
)

router = Router()


# ========== Ministry Endpoints ==========


@router.get("/ministries/", response=list[MinistryWithChildrenSchema])
def list_ministries(request):
    """府省一覧を取得（親子関係含む）."""
    # 親がないもの（トップレベル）のみ取得
    ministries = Ministry.objects.filter(parent__isnull=True).prefetch_related(
        "children"
    )

    result = []
    for ministry in ministries:
        children = [
            {
                "id": child.id,
                "code": child.code,
                "name": child.name,
                "parent_id": child.parent_id,
            }
            for child in ministry.children.all()
        ]
        result.append(
            {
                "id": ministry.id,
                "code": ministry.code,
                "name": ministry.name,
                "parent_id": ministry.parent_id,
                "children": children,
            }
        )

    return result


@router.get("/ministries/list/", response=MinistryListPaginatedResponseSchema)
def list_ministries_with_stats(
    request,
    year: Optional[int] = Query(None, description="年度フィルタ（指定なしで全年度累計）"),
    q: Optional[str] = Query(None, description="省庁名検索（部分一致）"),
    sort_by: str = Query("amount", description="ソート項目: amount（発注額）, count（件数）"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
):
    """省庁一覧を発注額または件数でソートして取得.

    - year指定なし: 全年度累計
    - year指定あり: その年度のみ
    - q指定: 省庁名で部分一致検索
    - 国の収入（最高価格入札など）は除外
    """
    # 国の支出のみを対象（is_revenue=False）
    queryset = Contract.objects.filter(is_revenue=False)

    if year:
        queryset = queryset.filter(fiscal_year=year)

    # 省庁名検索
    if q:
        matching_ministry_ids = Ministry.objects.filter(name__icontains=q).values_list("id", flat=True)
        queryset = queryset.filter(ministry_id__in=matching_ministry_ids)

    # ソート項目に応じて集計・ソート
    if sort_by == "count":
        order_field = "-contract_count"
    else:
        order_field = "-total_amount"

    # 省庁ごとに集計
    ministry_stats = (
        queryset.values("ministry_id")
        .annotate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )
        .order_by(order_field)
    )

    # ページネーション
    total_count = ministry_stats.count()
    total_pages = (total_count + page_size - 1) // page_size
    offset = (page - 1) * page_size
    paginated_stats = list(ministry_stats[offset : offset + page_size])

    # 省庁情報を取得（親省庁も含む）
    ministry_ids = [s["ministry_id"] for s in paginated_stats]
    ministries = {m.id: m for m in Ministry.objects.filter(id__in=ministry_ids).select_related("parent")}

    results = []
    for rank, data in enumerate(paginated_stats, start=offset + 1):
        ministry = ministries.get(data["ministry_id"])
        if ministry:
            results.append(
                {
                    "rank": rank,
                    "ministry_id": ministry.id,
                    "ministry_name": ministry.name,
                    "ministry_code": ministry.code,
                    "parent_ministry_name": ministry.parent.name if ministry.parent else None,
                    "total_amount": data["total_amount"] or 0,
                    "contract_count": data["contract_count"],
                }
            )

    return {
        "year": year,
        "sort_by": sort_by,
        "count": total_count,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "results": results,
    }


@router.get("/ministries/{ministry_id}/", response=MinistryDetailSchema)
def get_ministry(request, ministry_id: UUID):
    """省庁詳細を取得.

    国の収入（最高価格入札など）は集計から除外。
    """
    ministry = get_object_or_404(Ministry, id=ministry_id)

    # 集計情報を取得（国の支出のみ）
    stats = Contract.objects.filter(ministry=ministry, is_revenue=False).aggregate(
        total_contracts=Count("id"),
        total_amount=Sum("amount"),
    )

    return {
        "id": ministry.id,
        "code": ministry.code,
        "name": ministry.name,
        "parent_id": ministry.parent_id,
        "total_contracts": stats["total_contracts"] or 0,
        "total_amount": stats["total_amount"] or 0,
    }


@router.get("/ministries/{ministry_id}/contracts/", response=ContractListResponseSchema)
def list_ministry_contracts(
    request,
    ministry_id: UUID,
    year: Optional[int] = Query(None, description="年度フィルタ"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月フィルタ"),
    bid_type_id: Optional[UUID] = Query(None, description="入札方式フィルタ"),
    company_id: Optional[UUID] = Query(None, description="企業フィルタ"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    """府省の発注履歴を取得."""
    ministry = get_object_or_404(Ministry, id=ministry_id)

    queryset = Contract.objects.filter(ministry=ministry).select_related(
        "ministry", "bid_type", "company"
    )

    if year:
        queryset = queryset.filter(fiscal_year=year)

    if month:
        queryset = queryset.filter(contract_date__month=month)

    if bid_type_id:
        queryset = queryset.filter(bid_type_id=bid_type_id)

    if company_id:
        queryset = queryset.filter(company_id=company_id)

    queryset = queryset.order_by("-contract_date")

    # ページネーション
    total_count = queryset.count()
    total_pages = (total_count + page_size - 1) // page_size
    offset = (page - 1) * page_size
    contracts = queryset[offset : offset + page_size]

    return {
        "count": total_count,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "results": [
            {
                "id": c.id,
                "source_id": c.source_id,
                "title": c.title,
                "ministry": {"id": c.ministry.id, "name": c.ministry.name},
                "company": {
                    "id": c.company.id,
                    "corporate_number": c.company.corporate_number,
                    "name": c.company.name,
                },
                "bid_type": {"id": c.bid_type.id, "name": c.bid_type.name},
                "amount": c.amount,
                "expected_price": c.expected_price,
                "contract_date": c.contract_date,
                "fiscal_year": c.fiscal_year,
                "is_revenue": c.is_revenue,
            }
            for c in contracts
        ],
    }


@router.get("/ministries/{ministry_id}/sankey/", response=MinistrySankeyResponseSchema)
def get_ministry_sankey(
    request,
    ministry_id: UUID,
    year: int = Query(..., description="年度（必須）"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月フィルタ"),
    bid_type_id: Optional[UUID] = Query(None, description="入札方式フィルタ"),
):
    """省庁別サンキーダイアグラム用データを取得.

    指定省庁がどの企業に発注しているかを可視化するためのデータ。
    """
    ministry = get_object_or_404(Ministry, id=ministry_id)

    # 契約データを企業ごとに集計
    queryset = Contract.objects.filter(ministry=ministry, fiscal_year=year)

    if month:
        queryset = queryset.filter(contract_date__month=month)

    if bid_type_id:
        queryset = queryset.filter(bid_type_id=bid_type_id)

    company_amounts = (
        queryset.values("company_id")
        .annotate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )
        .order_by("-total_amount")[:50]  # 上位50社
    )

    # 企業情報を取得
    company_ids = [c["company_id"] for c in company_amounts]
    companies = {c.id: c for c in Company.objects.filter(id__in=company_ids)}

    nodes = []
    links = []

    # 省庁ノード（左側）
    ministry_node_id = f"ministry-{ministry.id}"
    nodes.append(
        {
            "id": ministry_node_id,
            "name": ministry.name,
            "type": "ministry",
        }
    )

    # 企業ノードとリンク（右側）
    for data in company_amounts:
        company = companies.get(data["company_id"])
        if company:
            company_node_id = f"company-{company.id}"
            nodes.append(
                {
                    "id": company_node_id,
                    "name": company.name,
                    "type": "company",
                }
            )
            links.append(
                {
                    "source": ministry_node_id,
                    "target": company_node_id,
                    "value": data["total_amount"],
                }
            )

    return {
        "ministry_id": ministry.id,
        "ministry_name": ministry.name,
        "year": year,
        "month": month,
        "bid_type_id": bid_type_id,
        "nodes": nodes,
        "links": links,
    }


@router.get("/ministries/{ministry_id}/stats/", response=MinistryStatsResponseSchema)
def get_ministry_stats(
    request,
    ministry_id: UUID,
    year: int = Query(..., description="年度（必須）"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月フィルタ"),
):
    """省庁の入札方式別統計を取得."""
    ministry = get_object_or_404(Ministry, id=ministry_id)

    queryset = Contract.objects.filter(ministry=ministry, fiscal_year=year)

    if month:
        queryset = queryset.filter(contract_date__month=month)

    # 全体統計
    total_stats = queryset.aggregate(
        total_contracts=Count("id"),
        total_amount=Sum("amount"),
    )
    total_amount = total_stats["total_amount"] or 0

    # 入札方式別統計
    bid_type_stats = (
        queryset.values("bid_type_id")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
        .order_by("-total_amount")
    )

    # 入札方式情報を取得
    bid_type_ids = [b["bid_type_id"] for b in bid_type_stats]
    bid_types = {b.id: b for b in BidType.objects.filter(id__in=bid_type_ids)}

    stats_list = []
    for data in bid_type_stats:
        bid_type = bid_types.get(data["bid_type_id"])
        if bid_type:
            amount = data["total_amount"] or 0
            stats_list.append(
                {
                    "bid_type_id": bid_type.id,
                    "bid_type_name": bid_type.name,
                    "contract_count": data["contract_count"],
                    "total_amount": amount,
                    "percentage": (amount / total_amount * 100) if total_amount > 0 else 0,
                }
            )

    return {
        "ministry_id": ministry.id,
        "ministry_name": ministry.name,
        "year": year,
        "month": month,
        "total_contracts": total_stats["total_contracts"] or 0,
        "total_amount": total_amount,
        "bid_type_stats": stats_list,
    }


# ========== Company Endpoints ==========


@router.get("/companies/", response=CompanyListResponseSchema)
def list_companies(
    request,
    q: Optional[str] = Query(None, description="検索ワード（企業名部分一致）"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    """企業一覧を取得."""
    queryset = Company.objects.all()

    if q:
        queryset = queryset.filter(name__icontains=q)

    queryset = queryset.order_by("name")

    # ページネーション
    total_count = queryset.count()
    total_pages = (total_count + page_size - 1) // page_size
    offset = (page - 1) * page_size
    companies = queryset[offset : offset + page_size]

    return {
        "count": total_count,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "results": [
            {
                "id": c.id,
                "corporate_number": c.corporate_number,
                "name": c.name,
                "address": c.address,
                "capital": c.capital,
            }
            for c in companies
        ],
    }


@router.get("/companies/list/", response=CompanyListPaginatedResponseSchema)
def list_companies_with_stats(
    request,
    year: Optional[int] = Query(None, description="年度フィルタ（指定なしで全年度累計）"),
    q: Optional[str] = Query(None, description="企業名検索（部分一致）"),
    sort_by: str = Query("amount", description="ソート項目: amount（受注額）, count（件数）"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
):
    """企業一覧を受注額または件数でソートして取得.

    - year指定なし: 全年度累計
    - year指定あり: その年度のみ
    - q指定: 企業名で部分一致検索
    - 国の収入（最高価格入札など）は除外
    """
    # 国の支出のみを対象（is_revenue=False）
    queryset = Contract.objects.filter(is_revenue=False)

    if year:
        queryset = queryset.filter(fiscal_year=year)

    # 企業名検索
    if q:
        matching_company_ids = Company.objects.filter(name__icontains=q).values_list("id", flat=True)
        queryset = queryset.filter(company_id__in=matching_company_ids)

    # ソート項目に応じて集計・ソート
    if sort_by == "count":
        order_field = "-contract_count"
    else:
        order_field = "-total_amount"

    # 企業ごとに集計
    company_stats = (
        queryset.values("company_id")
        .annotate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )
        .order_by(order_field)
    )

    # ページネーション
    total_count = company_stats.count()
    total_pages = (total_count + page_size - 1) // page_size
    offset = (page - 1) * page_size
    paginated_stats = list(company_stats[offset : offset + page_size])

    # 企業情報を取得
    company_ids = [s["company_id"] for s in paginated_stats]
    companies = {c.id: c for c in Company.objects.filter(id__in=company_ids)}

    results = []
    for rank, data in enumerate(paginated_stats, start=offset + 1):
        company = companies.get(data["company_id"])
        if company:
            results.append(
                {
                    "rank": rank,
                    "company_id": company.id,
                    "company_name": company.name,
                    "corporate_number": company.corporate_number,
                    "total_amount": data["total_amount"] or 0,
                    "contract_count": data["contract_count"],
                }
            )

    return {
        "year": year,
        "sort_by": sort_by,
        "count": total_count,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "results": results,
    }


@router.get("/companies/ranking/", response=CompanyRankingResponseSchema)
def get_company_ranking(
    request,
    year: int = Query(..., description="年度（必須）"),
    limit: int = Query(50, ge=1, le=200, description="上位N社"),
):
    """企業の受注額ランキングを取得.

    指定年度における企業の受注総額ランキングを返す。
    国の収入（最高価格入札など）は除外。
    """
    # 年度の契約データを企業ごとに集計（国の支出のみ）
    ranking_data = (
        Contract.objects.filter(fiscal_year=year, is_revenue=False)
        .values("company_id")
        .annotate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )
        .order_by("-total_amount")[:limit]
    )

    # 企業情報を取得
    company_ids = [r["company_id"] for r in ranking_data]
    companies = {c.id: c for c in Company.objects.filter(id__in=company_ids)}

    results = []
    for rank, data in enumerate(ranking_data, start=1):
        company = companies.get(data["company_id"])
        if company:
            results.append(
                {
                    "rank": rank,
                    "company_id": company.id,
                    "company_name": company.name,
                    "corporate_number": company.corporate_number,
                    "total_amount": data["total_amount"],
                    "contract_count": data["contract_count"],
                }
            )

    return {
        "year": year,
        "results": results,
    }


@router.get("/companies/{company_id}/", response=CompanyDetailSchema)
def get_company(request, company_id: UUID):
    """企業詳細を取得.

    売上（国の支出）と支出（国の収入）を分けて返す。
    """
    company = get_object_or_404(Company, id=company_id)

    # 全契約の集計
    total_stats = Contract.objects.filter(company=company).aggregate(
        total_contracts=Count("id"),
        total_amount=Sum("amount"),
    )

    # 売上（国の支出 = 企業の収入、is_revenue=False）
    revenue_stats = Contract.objects.filter(company=company, is_revenue=False).aggregate(
        revenue_contracts=Count("id"),
        revenue_amount=Sum("amount"),
    )

    # 支出（国の収入 = 企業の支出、is_revenue=True）
    expense_stats = Contract.objects.filter(company=company, is_revenue=True).aggregate(
        expense_contracts=Count("id"),
        expense_amount=Sum("amount"),
    )

    return {
        "id": company.id,
        "corporate_number": company.corporate_number,
        "name": company.name,
        "address": company.address,
        "capital": company.capital,
        "total_contracts": total_stats["total_contracts"] or 0,
        "total_amount": total_stats["total_amount"] or 0,
        "revenue_contracts": revenue_stats["revenue_contracts"] or 0,
        "revenue_amount": revenue_stats["revenue_amount"] or 0,
        "expense_contracts": expense_stats["expense_contracts"] or 0,
        "expense_amount": expense_stats["expense_amount"] or 0,
    }


@router.get("/companies/{company_id}/contracts/", response=ContractListResponseSchema)
def list_company_contracts(
    request,
    company_id: UUID,
    year: Optional[int] = Query(None, description="年度フィルタ"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月フィルタ"),
    ministry_id: Optional[UUID] = Query(None, description="省庁フィルタ"),
    bid_type_id: Optional[UUID] = Query(None, description="入札方式フィルタ"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    """企業の契約一覧を取得."""
    company = get_object_or_404(Company, id=company_id)

    queryset = Contract.objects.filter(company=company).select_related(
        "ministry", "bid_type", "company"
    )

    if year:
        queryset = queryset.filter(fiscal_year=year)

    if month:
        queryset = queryset.filter(contract_date__month=month)

    if bid_type_id:
        queryset = queryset.filter(bid_type_id=bid_type_id)

    if ministry_id:
        queryset = queryset.filter(ministry_id=ministry_id)

    queryset = queryset.order_by("-contract_date")

    # ページネーション
    total_count = queryset.count()
    total_pages = (total_count + page_size - 1) // page_size
    offset = (page - 1) * page_size
    contracts = queryset[offset : offset + page_size]

    return {
        "count": total_count,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "results": [
            {
                "id": c.id,
                "source_id": c.source_id,
                "title": c.title,
                "ministry": {"id": c.ministry.id, "name": c.ministry.name},
                "company": {
                    "id": c.company.id,
                    "corporate_number": c.company.corporate_number,
                    "name": c.company.name,
                },
                "bid_type": {"id": c.bid_type.id, "name": c.bid_type.name},
                "amount": c.amount,
                "expected_price": c.expected_price,
                "contract_date": c.contract_date,
                "fiscal_year": c.fiscal_year,
                "is_revenue": c.is_revenue,
            }
            for c in contracts
        ],
    }


@router.get("/companies/{company_id}/sankey/", response=CompanySankeyResponseSchema)
def get_company_sankey(
    request,
    company_id: UUID,
    year: Optional[int] = Query(None, description="年度フィルタ（省略時は全年度）"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月フィルタ"),
):
    """企業別サンキーダイアグラム用データを取得.

    指定企業がどの省庁から受注しているかを可視化するためのデータ。
    """
    company = get_object_or_404(Company, id=company_id)

    # 契約データを省庁ごとに集計
    queryset = Contract.objects.filter(company=company)

    if year:
        queryset = queryset.filter(fiscal_year=year)

    if month:
        queryset = queryset.filter(contract_date__month=month)

    ministry_amounts = (
        queryset.values("ministry_id")
        .annotate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )
        .order_by("-total_amount")
    )

    # 省庁情報を取得
    ministry_ids = [m["ministry_id"] for m in ministry_amounts]
    ministries = {m.id: m for m in Ministry.objects.filter(id__in=ministry_ids)}

    nodes = []
    links = []

    # 企業ノード（右側）
    company_node_id = f"company-{company.id}"
    nodes.append(
        {
            "id": company_node_id,
            "name": company.name,
            "type": "company",
        }
    )

    # 省庁ノードとリンク（左側）
    for data in ministry_amounts:
        ministry = ministries.get(data["ministry_id"])
        if ministry:
            ministry_node_id = f"ministry-{ministry.id}"
            nodes.append(
                {
                    "id": ministry_node_id,
                    "name": ministry.name,
                    "type": "ministry",
                }
            )
            links.append(
                {
                    "source": ministry_node_id,
                    "target": company_node_id,
                    "value": data["total_amount"],
                }
            )

    return {
        "company_id": company.id,
        "company_name": company.name,
        "year": year,
        "month": month,
        "nodes": nodes,
        "links": links,
    }


@router.get(
    "/companies/{company_id}/sankey/hierarchical/",
    response=HierarchicalSankeyResponseSchema,
)
def get_company_hierarchical_sankey(
    request,
    company_id: UUID,
    year: Optional[int] = Query(None, description="年度フィルタ（省略時は全年度）"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月フィルタ"),
):
    """企業別階層サンキーダイアグラム用データを取得.

    指定企業がどの省庁（階層構造含む）から受注しているかを可視化するためのデータ。
    省庁の親子関係を含む。
    """
    company = get_object_or_404(Company, id=company_id)

    # 全省庁を取得（親子関係含む）
    all_ministries = Ministry.objects.select_related("parent").all()
    ministry_map: dict[UUID, Ministry] = {m.id: m for m in all_ministries}

    # 省庁の階層レベルを計算
    def get_ministry_level(ministry: Ministry) -> int:
        level = 0
        current = ministry
        while current.parent_id:
            level += 1
            current = ministry_map.get(current.parent_id)
            if not current:
                break
        return level

    # 契約データを省庁ごとに集計（is_revenue=False: 国の支出のみ）
    queryset = Contract.objects.filter(company=company, is_revenue=False)

    if year:
        queryset = queryset.filter(fiscal_year=year)

    if month:
        queryset = queryset.filter(contract_date__month=month)

    ministry_amounts = list(
        queryset.values("ministry_id")
        .annotate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )
        .order_by("-total_amount")
    )

    # 関連する省庁IDを収集
    related_ministry_ids: set[UUID] = {m["ministry_id"] for m in ministry_amounts}

    # 関連省庁の親も全て含める
    def add_parents(ministry_id: UUID) -> None:
        ministry = ministry_map.get(ministry_id)
        if ministry and ministry.parent_id:
            related_ministry_ids.add(ministry.parent_id)
            add_parents(ministry.parent_id)

    for mid in list(related_ministry_ids):
        add_parents(mid)

    # 省庁の直接発注額マップ
    ministry_direct_amounts: dict[UUID, int] = {
        m["ministry_id"]: m["total_amount"] for m in ministry_amounts
    }

    # 子孫省庁の流出額合計を計算（再帰）
    def get_descendants_outflow(ministry_id: UUID) -> int:
        """子孫省庁の流出額合計を取得（自身は含まない）."""
        total = 0
        for m in all_ministries:
            if m.parent_id == ministry_id and m.id in related_ministry_ids:
                total += ministry_direct_amounts.get(m.id, 0)
                total += get_descendants_outflow(m.id)
        return total

    # ノードを構築
    nodes: list[HierarchicalSankeyNodeSchema] = []
    node_ids: set[str] = set()

    # 省庁ノード（階層順にソート）
    sorted_ministries = sorted(
        [m for m in all_ministries if m.id in related_ministry_ids],
        key=lambda m: (get_ministry_level(m), m.code),
    )

    for ministry in sorted_ministries:
        node_id = f"ministry-{ministry.id}"
        if node_id not in node_ids:
            parent_node_id = (
                f"ministry-{ministry.parent_id}" if ministry.parent_id else None
            )
            nodes.append(
                HierarchicalSankeyNodeSchema(
                    id=node_id,
                    name=ministry.name,
                    type="ministry",
                    level=get_ministry_level(ministry),
                    parent_id=parent_node_id,
                )
            )
            node_ids.add(node_id)

    # 企業ノード（右側に1つ）
    company_node_id = f"company-{company.id}"
    nodes.append(
        HierarchicalSankeyNodeSchema(
            id=company_node_id,
            name=company.name,
            type="company",
            level=99,
            parent_id=None,
        )
    )
    node_ids.add(company_node_id)

    # リンクを構築
    links: list[SankeyLinkSchema] = []

    # 省庁間リンク（親 → 子）
    for ministry in sorted_ministries:
        if ministry.parent_id and ministry.parent_id in related_ministry_ids:
            # 子省庁自身の直接発注額 + その子孫の発注額
            child_total = ministry_direct_amounts.get(
                ministry.id, 0
            ) + get_descendants_outflow(ministry.id)
            if child_total > 0:
                links.append(
                    SankeyLinkSchema(
                        source=f"ministry-{ministry.parent_id}",
                        target=f"ministry-{ministry.id}",
                        value=child_total,
                    )
                )

    # 省庁 → 企業リンク（直接発注がある省庁から）
    for ministry_id, amount in ministry_direct_amounts.items():
        if amount > 0:
            links.append(
                SankeyLinkSchema(
                    source=f"ministry-{ministry_id}",
                    target=company_node_id,
                    value=amount,
                )
            )

    return HierarchicalSankeyResponseSchema(nodes=nodes, links=links)


@router.get("/companies/{company_id}/summary/", response=CompanySummaryResponseSchema)
def get_company_summary(
    request,
    company_id: UUID,
    year: Optional[int] = Query(None, description="年度フィルタ"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月フィルタ（年度必須）"),
):
    """企業の年度別・月別集計を取得.

    - 指定なし: 全年度の年度別集計一覧
    - year指定: その年度の集計（1レコード）
    - year+month指定: その年度・月の集計（1レコード）
    """
    company = get_object_or_404(Company, id=company_id)

    # 月指定があるのに年度指定がない場合はエラー
    if month and not year:
        from ninja.errors import HttpError

        raise HttpError(400, "月を指定する場合は年度も指定してください")

    queryset = Contract.objects.filter(company=company)

    if year:
        queryset = queryset.filter(fiscal_year=year)

    if month:
        # 月指定: contract_dateの月でフィルタ
        queryset = queryset.filter(contract_date__month=month)

        # 月別集計
        stats = queryset.aggregate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )

        summaries = [
            {
                "fiscal_year": year,
                "month": month,
                "total_amount": stats["total_amount"] or 0,
                "contract_count": stats["contract_count"] or 0,
            }
        ]

        return {
            "company_id": company.id,
            "company_name": company.name,
            "summaries": summaries,
            "total_amount": stats["total_amount"] or 0,
            "total_contracts": stats["contract_count"] or 0,
        }

    elif year:
        # 年度指定のみ: その年度の集計
        stats = queryset.aggregate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )

        summaries = [
            {
                "fiscal_year": year,
                "total_amount": stats["total_amount"] or 0,
                "contract_count": stats["contract_count"] or 0,
            }
        ]

        return {
            "company_id": company.id,
            "company_name": company.name,
            "summaries": summaries,
            "total_amount": stats["total_amount"] or 0,
            "total_contracts": stats["contract_count"] or 0,
        }

    else:
        # 指定なし: 全年度の年度別集計
        yearly_stats = (
            queryset.values("fiscal_year")
            .annotate(
                total_amount=Sum("amount"),
                contract_count=Count("id"),
            )
            .order_by("-fiscal_year")
        )

        summaries = [
            {
                "fiscal_year": s["fiscal_year"],
                "total_amount": s["total_amount"] or 0,
                "contract_count": s["contract_count"] or 0,
            }
            for s in yearly_stats
        ]

        # 全体の合計
        total_stats = queryset.aggregate(
            total_amount=Sum("amount"),
            contract_count=Count("id"),
        )

        return {
            "company_id": company.id,
            "company_name": company.name,
            "summaries": summaries,
            "total_amount": total_stats["total_amount"] or 0,
            "total_contracts": total_stats["contract_count"] or 0,
        }


# ========== Sankey Endpoints ==========


@router.get("/sankey/", response=SankeyResponseSchema)
def get_sankey_data(
    request,
    year: Optional[int] = Query(None, description="年度フィルタ（省略時は全年度）"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月"),
    ministry_id: Optional[UUID] = Query(None, description="府省ID（ドリルダウン）"),
    limit: int = Query(50, ge=1, le=200, description="上位N社"),
    min_amount: Optional[int] = Query(None, description="最低金額フィルタ"),
):
    """サンキーダイアグラム用データを取得.

    国の収入（最高価格入札など）は除外。
    """
    queryset = MinistryCompanySummary.objects.filter(is_revenue=False).select_related(
        "ministry", "company"
    )

    if year:
        queryset = queryset.filter(fiscal_year=year)

    if month:
        queryset = queryset.filter(month=month)

    if ministry_id:
        queryset = queryset.filter(ministry_id=ministry_id)

    if min_amount:
        queryset = queryset.filter(total_amount__gte=min_amount)

    # 月が指定されていない場合は全体で集計
    if month:
        summaries = queryset.order_by("-total_amount")[:limit]
    else:
        # 全体の集計（府省-企業ごとに合算）
        summaries = list(
            queryset.values("ministry_id", "company_id")
            .annotate(
                total_amount=Sum("total_amount"),
                contract_count=Sum("contract_count"),
            )
            .order_by("-total_amount")[:limit]
        )

        # 府省・企業情報を取得するために再度クエリ
        ministry_ids = [s["ministry_id"] for s in summaries]
        company_ids = [s["company_id"] for s in summaries]

        ministries = {m.id: m for m in Ministry.objects.filter(id__in=ministry_ids)}
        companies = {c.id: c for c in Company.objects.filter(id__in=company_ids)}

    nodes: list[SankeyNodeSchema] = []
    links: list[SankeyLinkSchema] = []
    node_ids: set[str] = set()

    if month:
        # 月指定の場合
        for summary in summaries:
            ministry_node_id = f"ministry-{summary.ministry_id}"
            company_node_id = f"company-{summary.company_id}"

            if ministry_node_id not in node_ids:
                nodes.append(
                    SankeyNodeSchema(
                        id=ministry_node_id,
                        name=summary.ministry.name,
                        type="ministry",
                    )
                )
                node_ids.add(ministry_node_id)

            if company_node_id not in node_ids:
                nodes.append(
                    SankeyNodeSchema(
                        id=company_node_id,
                        name=summary.company.name,
                        type="company",
                    )
                )
                node_ids.add(company_node_id)

            links.append(
                SankeyLinkSchema(
                    source=ministry_node_id,
                    target=company_node_id,
                    value=summary.total_amount,
                )
            )
    else:
        # 年度全体の場合
        for summary in summaries:
            ministry = ministries.get(summary["ministry_id"])
            company = companies.get(summary["company_id"])

            if not ministry or not company:
                continue

            ministry_node_id = f"ministry-{ministry.id}"
            company_node_id = f"company-{company.id}"

            if ministry_node_id not in node_ids:
                nodes.append(
                    SankeyNodeSchema(
                        id=ministry_node_id,
                        name=ministry.name,
                        type="ministry",
                    )
                )
                node_ids.add(ministry_node_id)

            if company_node_id not in node_ids:
                nodes.append(
                    SankeyNodeSchema(
                        id=company_node_id,
                        name=company.name,
                        type="company",
                    )
                )
                node_ids.add(company_node_id)

            links.append(
                SankeyLinkSchema(
                    source=ministry_node_id,
                    target=company_node_id,
                    value=summary["total_amount"],
                )
            )

    return SankeyResponseSchema(nodes=nodes, links=links)


@router.get("/sankey/hierarchical/", response=HierarchicalSankeyResponseSchema)
def get_hierarchical_sankey_data(
    request,
    year: Optional[int] = Query(None, description="年度フィルタ（省略時は全年度）"),
    limit: int = Query(50, ge=1, le=200, description="上位N社（企業）"),
    min_amount: Optional[int] = Query(None, description="最低金額フィルタ"),
):
    """階層サンキーダイアグラム用データを取得.

    省庁の親子関係を含む3層構造:
    - 親省庁 → 子省庁 → 孫省庁 → 企業

    全ての省庁を表示し、契約データがある省庁から企業へのリンクを生成する。
    """
    # 全省庁を取得（親子関係含む）
    all_ministries = Ministry.objects.select_related("parent").all()

    # 省庁のマップを作成
    ministry_map: dict[UUID, Ministry] = {m.id: m for m in all_ministries}

    # 省庁の階層レベルを計算
    def get_ministry_level(ministry: Ministry) -> int:
        level = 0
        current = ministry
        while current.parent_id:
            level += 1
            current = ministry_map.get(current.parent_id)
            if not current:
                break
        return level

    # 契約データを集計（省庁-企業ペア）
    # is_revenue=False: 国の支出（企業への発注）のみ
    queryset = MinistryCompanySummary.objects.filter(is_revenue=False)
    if year:
        queryset = queryset.filter(fiscal_year=year)

    summaries = (
        queryset.values("ministry_id", "company_id")
        .annotate(
            total_amount=Sum("total_amount"),
            contract_count=Sum("contract_count"),
        )
    )

    if min_amount:
        summaries = summaries.filter(total_amount__gte=min_amount)

    # 企業ごとの合計金額を計算して上位N社を取得
    company_totals: dict[UUID, int] = {}
    ministry_company_amounts: dict[tuple[UUID, UUID], int] = {}

    for s in summaries:
        company_id = s["company_id"]
        ministry_id = s["ministry_id"]
        amount = s["total_amount"]

        company_totals[company_id] = company_totals.get(company_id, 0) + amount
        ministry_company_amounts[(ministry_id, company_id)] = amount

    # 上位N社の企業IDを取得
    top_companies = sorted(
        company_totals.items(), key=lambda x: x[1], reverse=True
    )[:limit]
    top_company_ids = {c[0] for c in top_companies}

    # 企業情報を取得
    companies = {
        c.id: c for c in Company.objects.filter(id__in=top_company_ids)
    }

    # 上位企業に関連する省庁IDを収集
    related_ministry_ids: set[UUID] = set()
    for (ministry_id, company_id), _ in ministry_company_amounts.items():
        if company_id in top_company_ids:
            related_ministry_ids.add(ministry_id)

    # 関連省庁の親も全て含める
    def add_parents(ministry_id: UUID) -> None:
        ministry = ministry_map.get(ministry_id)
        if ministry and ministry.parent_id:
            related_ministry_ids.add(ministry.parent_id)
            add_parents(ministry.parent_id)

    for mid in list(related_ministry_ids):
        add_parents(mid)

    # ノードを構築
    nodes: list[HierarchicalSankeyNodeSchema] = []
    node_ids: set[str] = set()

    # 省庁ノード（階層順にソート: 親 → 子 → 孫）
    sorted_ministries = sorted(
        [m for m in all_ministries if m.id in related_ministry_ids],
        key=lambda m: (get_ministry_level(m), m.code),
    )

    for ministry in sorted_ministries:
        node_id = f"ministry-{ministry.id}"
        if node_id not in node_ids:
            parent_node_id = (
                f"ministry-{ministry.parent_id}" if ministry.parent_id else None
            )
            nodes.append(
                HierarchicalSankeyNodeSchema(
                    id=node_id,
                    name=ministry.name,
                    type="ministry",
                    level=get_ministry_level(ministry),
                    parent_id=parent_node_id,
                )
            )
            node_ids.add(node_id)

    # 企業ノード
    for company_id in top_company_ids:
        company = companies.get(company_id)
        if company:
            node_id = f"company-{company_id}"
            nodes.append(
                HierarchicalSankeyNodeSchema(
                    id=node_id,
                    name=company.name,
                    type="company",
                    level=99,
                    parent_id=None,
                )
            )
            node_ids.add(node_id)

    # リンクを構築
    links: list[SankeyLinkSchema] = []

    # 各省庁から企業への直接発注額（その省庁自身の契約のみ）
    ministry_direct_outflow: dict[UUID, int] = {}
    for (ministry_id, company_id), amount in ministry_company_amounts.items():
        if company_id in top_company_ids:
            ministry_direct_outflow[ministry_id] = (
                ministry_direct_outflow.get(ministry_id, 0) + amount
            )

    # 子孫省庁の流出額合計を計算（再帰）
    def get_descendants_outflow(ministry_id: UUID) -> int:
        """子孫省庁の流出額合計を取得（自身は含まない）."""
        total = 0
        for m in all_ministries:
            if m.parent_id == ministry_id:
                # 子省庁自身の直接発注額 + その子孫の発注額
                total += ministry_direct_outflow.get(m.id, 0)
                total += get_descendants_outflow(m.id)
        return total

    # 省庁間リンク（親 → 子）: 子省庁とその子孫の企業への合計金額を流す
    for ministry in sorted_ministries:
        if ministry.parent_id and ministry.parent_id in related_ministry_ids:
            # 子省庁自身の直接発注額 + その子孫の発注額
            child_total = ministry_direct_outflow.get(ministry.id, 0) + get_descendants_outflow(ministry.id)
            if child_total > 0:
                links.append(
                    SankeyLinkSchema(
                        source=f"ministry-{ministry.parent_id}",
                        target=f"ministry-{ministry.id}",
                        value=child_total,
                    )
                )

    # 省庁 → 企業リンク（全ての省庁から直接発注があればリンク）
    for (ministry_id, company_id), amount in ministry_company_amounts.items():
        if company_id not in top_company_ids:
            continue

        # その省庁が直接企業に発注しているならリンクを作成
        links.append(
            SankeyLinkSchema(
                source=f"ministry-{ministry_id}",
                target=f"company-{company_id}",
                value=amount,
            )
        )

    return HierarchicalSankeyResponseSchema(nodes=nodes, links=links)


# ========== Stats Endpoints ==========


@router.get("/stats/", response=StatsResponseSchema)
def get_stats(
    request,
    year: Optional[int] = Query(None, description="年度フィルタ（指定時はその年度の統計）"),
):
    """全体統計を取得.

    - year指定なし: 全期間の統計
    - year指定あり: その年度の統計
    - 国の収入（最高価格入札など）は除外
    """
    # 国の支出のみを対象
    base_queryset = Contract.objects.filter(is_revenue=False)

    if year:
        # 年度指定時
        contract_stats = base_queryset.filter(fiscal_year=year).aggregate(
            total_contracts=Count("id"),
            total_amount=Sum("amount"),
        )
        # その年度に契約がある企業数
        total_companies = (
            base_queryset.filter(fiscal_year=year)
            .values("company_id")
            .distinct()
            .count()
        )
        # その年度に契約がある府省数
        total_ministries = (
            base_queryset.filter(fiscal_year=year)
            .values("ministry_id")
            .distinct()
            .count()
        )
    else:
        # 全期間
        contract_stats = base_queryset.aggregate(
            total_contracts=Count("id"),
            total_amount=Sum("amount"),
        )
        total_companies = base_queryset.values("company_id").distinct().count()
        total_ministries = base_queryset.values("ministry_id").distinct().count()

    # 年度別統計（常に全年度分を返す、国の支出のみ）
    year_stats = (
        base_queryset.values("fiscal_year")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
        .order_by("-fiscal_year")
    )

    return {
        "total_contracts": contract_stats["total_contracts"] or 0,
        "total_amount": contract_stats["total_amount"] or 0,
        "total_companies": total_companies,
        "total_ministries": total_ministries,
        "available_years": [
            {
                "year": y["fiscal_year"],
                "contract_count": y["contract_count"],
                "total_amount": y["total_amount"],
            }
            for y in year_stats
        ],
    }


@router.get("/years/", response=list[int])
def list_years(request):
    """利用可能な年度一覧を取得."""
    years = (
        Contract.objects.values_list("fiscal_year", flat=True)
        .distinct()
        .order_by("-fiscal_year")
    )
    return list(years)


# ========== Bid Type Analysis Endpoints ==========


@router.get("/bid-types/", response=list[BidTypeSchema])
def list_bid_types(request):
    """入札方式一覧を取得."""
    bid_types = BidType.objects.all().order_by("code")
    return [
        {
            "id": bt.id,
            "code": bt.code,
            "name": bt.name,
        }
        for bt in bid_types
    ]


@router.get("/bid-types/analysis/total/", response=BidTypeTotalAnalysisResponseSchema)
def get_bid_type_total_analysis(request):
    """入札方式別の全年度累計分析を取得.

    全年度における入札方式別の契約件数・金額・割合を返す。
    0件の入札方式も含めて全て返す。
    """
    queryset = Contract.objects.all()

    # 全体統計
    total_stats = queryset.aggregate(
        total_contracts=Count("id"),
        total_amount=Sum("amount"),
    )
    total_amount = total_stats["total_amount"] or 0

    # 入札方式別統計
    bid_type_stats = (
        queryset.values("bid_type_id")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
    )

    # 統計データを辞書化
    stats_by_bid_type = {
        data["bid_type_id"]: {
            "contract_count": data["contract_count"],
            "total_amount": data["total_amount"] or 0,
        }
        for data in bid_type_stats
    }

    # 全入札方式を取得（0件のものも含む）
    all_bid_types = BidType.objects.all().order_by("name")

    bid_type_list = []
    for bid_type in all_bid_types:
        stats = stats_by_bid_type.get(bid_type.id, {"contract_count": 0, "total_amount": 0})
        amount = stats["total_amount"]
        bid_type_list.append(
            {
                "bid_type_id": bid_type.id,
                "bid_type_name": bid_type.name,
                "contract_count": stats["contract_count"],
                "total_amount": amount,
                "percentage": (amount / total_amount * 100) if total_amount > 0 else 0,
            }
        )

    # 金額順でソート
    bid_type_list.sort(key=lambda x: x["total_amount"], reverse=True)

    return {
        "total_contracts": total_stats["total_contracts"] or 0,
        "total_amount": total_amount,
        "bid_types": bid_type_list,
    }


@router.get("/bid-types/analysis/", response=BidTypeAnalysisResponseSchema)
def get_bid_type_analysis(
    request,
    year: int = Query(..., description="年度（必須）"),
):
    """入札方式別の全体分析を取得.

    指定年度における入札方式別の契約件数・金額・割合を返す。
    0件の入札方式も含めて全て返す。
    """
    queryset = Contract.objects.filter(fiscal_year=year)

    # 全体統計
    total_stats = queryset.aggregate(
        total_contracts=Count("id"),
        total_amount=Sum("amount"),
    )
    total_amount = total_stats["total_amount"] or 0

    # 入札方式別統計
    bid_type_stats = (
        queryset.values("bid_type_id")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
    )

    # 統計データを辞書化
    stats_by_bid_type = {
        data["bid_type_id"]: {
            "contract_count": data["contract_count"],
            "total_amount": data["total_amount"] or 0,
        }
        for data in bid_type_stats
    }

    # 全入札方式を取得（0件のものも含む）
    all_bid_types = BidType.objects.all().order_by("name")

    bid_type_list = []
    for bid_type in all_bid_types:
        stats = stats_by_bid_type.get(bid_type.id, {"contract_count": 0, "total_amount": 0})
        amount = stats["total_amount"]
        bid_type_list.append(
            {
                "bid_type_id": bid_type.id,
                "bid_type_name": bid_type.name,
                "contract_count": stats["contract_count"],
                "total_amount": amount,
                "percentage": (amount / total_amount * 100) if total_amount > 0 else 0,
            }
        )

    # 金額順でソート
    bid_type_list.sort(key=lambda x: x["total_amount"], reverse=True)

    return {
        "year": year,
        "total_contracts": total_stats["total_contracts"] or 0,
        "total_amount": total_amount,
        "bid_types": bid_type_list,
    }


@router.get("/bid-types/{bid_type_id}/companies/total/", response=CompanyBidTypeTotalRankingResponseSchema)
def get_company_bid_type_total_ranking(
    request,
    bid_type_id: UUID,
    limit: int = Query(50, ge=1, le=200, description="上位N社"),
):
    """特定入札方式での企業別ランキングを取得（全年度累計）."""
    bid_type = get_object_or_404(BidType, id=bid_type_id)

    # 全年度累計の企業ごと集計
    ranking_data = (
        Contract.objects.filter(bid_type=bid_type)
        .values("company_id")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
        .order_by("-total_amount")[:limit]
    )

    # 企業情報を取得
    company_ids = [r["company_id"] for r in ranking_data]
    companies = {c.id: c for c in Company.objects.filter(id__in=company_ids)}

    results = []
    for rank, data in enumerate(ranking_data, start=1):
        company = companies.get(data["company_id"])
        if company:
            results.append(
                {
                    "rank": rank,
                    "company_id": company.id,
                    "company_name": company.name,
                    "corporate_number": company.corporate_number,
                    "contract_count": data["contract_count"],
                    "total_amount": data["total_amount"] or 0,
                }
            )

    return {
        "bid_type_id": bid_type.id,
        "bid_type_name": bid_type.name,
        "results": results,
    }


@router.get("/bid-types/{bid_type_id}/ministries/total/", response=MinistryBidTypeTotalRankingResponseSchema)
def get_ministry_bid_type_total_ranking(
    request,
    bid_type_id: UUID,
    limit: int = Query(50, ge=1, le=200, description="上位N機関"),
):
    """特定入札方式での省庁別ランキングを取得（全年度累計）."""
    bid_type = get_object_or_404(BidType, id=bid_type_id)

    # 全年度累計の省庁ごと集計
    ranking_data = (
        Contract.objects.filter(bid_type=bid_type)
        .values("ministry_id")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
        .order_by("-total_amount")[:limit]
    )

    # 省庁情報を取得
    ministry_ids = [r["ministry_id"] for r in ranking_data]
    ministries = {m.id: m for m in Ministry.objects.filter(id__in=ministry_ids)}

    # 各省庁の全体金額を取得して割合計算
    ministry_totals = {
        m["ministry_id"]: m["total_amount"]
        for m in Contract.objects.filter(ministry_id__in=ministry_ids)
        .values("ministry_id")
        .annotate(total_amount=Sum("amount"))
    }

    results = []
    for rank, data in enumerate(ranking_data, start=1):
        ministry = ministries.get(data["ministry_id"])
        if ministry:
            ministry_total = ministry_totals.get(data["ministry_id"], 0)
            amount = data["total_amount"] or 0
            results.append(
                {
                    "rank": rank,
                    "ministry_id": ministry.id,
                    "ministry_name": ministry.name,
                    "contract_count": data["contract_count"],
                    "total_amount": amount,
                    "percentage": (amount / ministry_total * 100) if ministry_total > 0 else 0,
                }
            )

    return {
        "bid_type_id": bid_type.id,
        "bid_type_name": bid_type.name,
        "results": results,
    }


@router.get("/bid-types/{bid_type_id}/ministries/", response=MinistryBidTypeRankingResponseSchema)
def get_ministry_bid_type_ranking(
    request,
    bid_type_id: UUID,
    year: int = Query(..., description="年度（必須）"),
    limit: int = Query(20, ge=1, le=100, description="上位N機関"),
):
    """特定入札方式での省庁別ランキングを取得.

    指定入札方式での受注額が多い省庁のランキング。
    """
    bid_type = get_object_or_404(BidType, id=bid_type_id)

    # 入札方式別の省庁ごと集計
    ranking_data = (
        Contract.objects.filter(fiscal_year=year, bid_type=bid_type)
        .values("ministry_id")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
        .order_by("-total_amount")[:limit]
    )

    # 省庁情報を取得
    ministry_ids = [r["ministry_id"] for r in ranking_data]
    ministries = {m.id: m for m in Ministry.objects.filter(id__in=ministry_ids)}

    # 各省庁の全体金額を取得して割合計算
    ministry_totals = {
        m["ministry_id"]: m["total_amount"]
        for m in Contract.objects.filter(fiscal_year=year, ministry_id__in=ministry_ids)
        .values("ministry_id")
        .annotate(total_amount=Sum("amount"))
    }

    results = []
    for rank, data in enumerate(ranking_data, start=1):
        ministry = ministries.get(data["ministry_id"])
        if ministry:
            ministry_total = ministry_totals.get(data["ministry_id"], 0)
            amount = data["total_amount"] or 0
            results.append(
                {
                    "rank": rank,
                    "ministry_id": ministry.id,
                    "ministry_name": ministry.name,
                    "contract_count": data["contract_count"],
                    "total_amount": amount,
                    "percentage": (amount / ministry_total * 100) if ministry_total > 0 else 0,
                }
            )

    return {
        "year": year,
        "bid_type_id": bid_type.id,
        "bid_type_name": bid_type.name,
        "results": results,
    }


@router.get("/bid-types/{bid_type_id}/companies/", response=CompanyBidTypeRankingResponseSchema)
def get_company_bid_type_ranking(
    request,
    bid_type_id: UUID,
    year: int = Query(..., description="年度（必須）"),
    limit: int = Query(20, ge=1, le=100, description="上位N社"),
):
    """特定入札方式での企業別ランキングを取得.

    指定入札方式での受注額が多い企業のランキング。
    """
    bid_type = get_object_or_404(BidType, id=bid_type_id)

    # 入札方式別の企業ごと集計
    ranking_data = (
        Contract.objects.filter(fiscal_year=year, bid_type=bid_type)
        .values("company_id")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
        .order_by("-total_amount")[:limit]
    )

    # 企業情報を取得
    company_ids = [r["company_id"] for r in ranking_data]
    companies = {c.id: c for c in Company.objects.filter(id__in=company_ids)}

    results = []
    for rank, data in enumerate(ranking_data, start=1):
        company = companies.get(data["company_id"])
        if company:
            results.append(
                {
                    "rank": rank,
                    "company_id": company.id,
                    "company_name": company.name,
                    "corporate_number": company.corporate_number,
                    "contract_count": data["contract_count"],
                    "total_amount": data["total_amount"] or 0,
                }
            )

    return {
        "year": year,
        "bid_type_id": bid_type.id,
        "bid_type_name": bid_type.name,
        "results": results,
    }


@router.get("/bid-types/{bid_type_id}/sankey/", response=BidTypeSankeyResponseSchema)
def get_bid_type_sankey(
    request,
    bid_type_id: UUID,
    year: int = Query(..., description="年度（必須）"),
    limit: int = Query(30, ge=1, le=100, description="上位N件"),
):
    """特定入札方式のサンキーダイアグラム用データを取得.

    省庁 → 企業 の資金フローを入札方式でフィルタ。
    """
    bid_type = get_object_or_404(BidType, id=bid_type_id)

    # 省庁-企業ペアの集計
    flow_data = (
        Contract.objects.filter(fiscal_year=year, bid_type=bid_type)
        .values("ministry_id", "company_id")
        .annotate(
            total_amount=Sum("amount"),
        )
        .order_by("-total_amount")[:limit]
    )

    # 省庁・企業情報を取得
    ministry_ids = list(set(f["ministry_id"] for f in flow_data))
    company_ids = list(set(f["company_id"] for f in flow_data))

    ministries = {m.id: m for m in Ministry.objects.filter(id__in=ministry_ids)}
    companies = {c.id: c for c in Company.objects.filter(id__in=company_ids)}

    nodes = []
    links = []
    node_ids = set()

    for data in flow_data:
        ministry = ministries.get(data["ministry_id"])
        company = companies.get(data["company_id"])

        if not ministry or not company:
            continue

        ministry_node_id = f"ministry-{ministry.id}"
        company_node_id = f"company-{company.id}"

        if ministry_node_id not in node_ids:
            nodes.append(
                {
                    "id": ministry_node_id,
                    "name": ministry.name,
                    "type": "ministry",
                }
            )
            node_ids.add(ministry_node_id)

        if company_node_id not in node_ids:
            nodes.append(
                {
                    "id": company_node_id,
                    "name": company.name,
                    "type": "company",
                }
            )
            node_ids.add(company_node_id)

        links.append(
            {
                "source": ministry_node_id,
                "target": company_node_id,
                "value": data["total_amount"],
            }
        )

    return {
        "year": year,
        "bid_type_id": bid_type.id,
        "bid_type_name": bid_type.name,
        "nodes": nodes,
        "links": links,
    }


@router.get("/bid-types/contracts/", response=ContractListResponseSchema)
def list_bid_type_contracts(
    request,
    bid_type_id: UUID = Query(..., description="入札方式ID（必須）"),
    year: Optional[int] = Query(None, description="年度フィルタ"),
    ministry_id: Optional[UUID] = Query(None, description="省庁フィルタ"),
    company_id: Optional[UUID] = Query(None, description="企業フィルタ"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    """入札方式別の契約一覧を取得."""
    queryset = Contract.objects.filter(bid_type_id=bid_type_id).select_related(
        "ministry", "bid_type", "company"
    )

    if year:
        queryset = queryset.filter(fiscal_year=year)

    if ministry_id:
        queryset = queryset.filter(ministry_id=ministry_id)

    if company_id:
        queryset = queryset.filter(company_id=company_id)

    queryset = queryset.order_by("-contract_date")

    # ページネーション
    total_count = queryset.count()
    total_pages = (total_count + page_size - 1) // page_size
    offset = (page - 1) * page_size
    contracts = queryset[offset : offset + page_size]

    return {
        "count": total_count,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "results": [
            {
                "id": c.id,
                "source_id": c.source_id,
                "title": c.title,
                "ministry": {"id": c.ministry.id, "name": c.ministry.name},
                "company": {
                    "id": c.company.id,
                    "corporate_number": c.company.corporate_number,
                    "name": c.company.name,
                },
                "bid_type": {"id": c.bid_type.id, "name": c.bid_type.name},
                "amount": c.amount,
                "expected_price": c.expected_price,
                "contract_date": c.contract_date,
                "fiscal_year": c.fiscal_year,
                "is_revenue": c.is_revenue,
            }
            for c in contracts
        ],
    }
