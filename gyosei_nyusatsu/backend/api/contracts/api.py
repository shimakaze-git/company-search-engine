"""Django Ninja API endpoints for contracts app."""

from typing import Optional
from uuid import UUID

from django.db.models import Count, Sum
from django.shortcuts import get_object_or_404
from ninja import Query, Router

from .models import Company, Contract, Ministry, MinistryCompanySummary
from .schemas import (
    CompanyDetailSchema,
    CompanyListResponseSchema,
    CompanyMonthlySummarySchema,
    CompanySchema,
    CompanySummaryResponseSchema,
    CompanyYearlySummarySchema,
    ContractListResponseSchema,
    ContractSchema,
    HierarchicalSankeyNodeSchema,
    HierarchicalSankeyResponseSchema,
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


@router.get("/ministries/{ministry_id}/contracts/", response=ContractListResponseSchema)
def list_ministry_contracts(
    request,
    ministry_id: UUID,
    year: Optional[int] = Query(None, description="年度フィルタ"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月フィルタ"),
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
            }
            for c in contracts
        ],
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


@router.get("/companies/{company_id}/", response=CompanyDetailSchema)
def get_company(request, company_id: UUID):
    """企業詳細を取得."""
    company = get_object_or_404(Company, id=company_id)

    # 集計情報を取得
    stats = Contract.objects.filter(company=company).aggregate(
        total_contracts=Count("id"),
        total_amount=Sum("amount"),
    )

    return {
        "id": company.id,
        "corporate_number": company.corporate_number,
        "name": company.name,
        "address": company.address,
        "capital": company.capital,
        "total_contracts": stats["total_contracts"] or 0,
        "total_amount": stats["total_amount"] or 0,
    }


@router.get("/companies/{company_id}/contracts/", response=ContractListResponseSchema)
def list_company_contracts(
    request,
    company_id: UUID,
    year: Optional[int] = Query(None, description="年度フィルタ"),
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
            }
            for c in contracts
        ],
    }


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
    year: int = Query(..., description="年度（必須）"),
    month: Optional[int] = Query(None, ge=1, le=12, description="月"),
    ministry_id: Optional[UUID] = Query(None, description="府省ID（ドリルダウン）"),
    limit: int = Query(50, ge=1, le=200, description="上位N社"),
    min_amount: Optional[int] = Query(None, description="最低金額フィルタ"),
):
    """サンキーダイアグラム用データを取得."""
    queryset = MinistryCompanySummary.objects.filter(fiscal_year=year).select_related(
        "ministry", "company"
    )

    if month:
        queryset = queryset.filter(month=month)

    if ministry_id:
        queryset = queryset.filter(ministry_id=ministry_id)

    if min_amount:
        queryset = queryset.filter(total_amount__gte=min_amount)

    # 月が指定されていない場合は年度全体で集計
    if month:
        summaries = queryset.order_by("-total_amount")[:limit]
    else:
        # 年度全体の集計（府省-企業ごとに合算）
        summaries = (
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
    year: int = Query(..., description="年度（必須）"),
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

    # 年度の契約データを集計（省庁-企業ペア）
    summaries = (
        MinistryCompanySummary.objects.filter(fiscal_year=year)
        .values("ministry_id", "company_id")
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

    # 省庁間リンク（親 → 子）: 子省庁の企業への合計金額を親から子へ流す
    ministry_outflow: dict[UUID, int] = {}  # 各省庁から企業への流出額

    for (ministry_id, company_id), amount in ministry_company_amounts.items():
        if company_id in top_company_ids:
            ministry_outflow[ministry_id] = (
                ministry_outflow.get(ministry_id, 0) + amount
            )

    # 子省庁の金額を親省庁に積み上げ
    def get_total_outflow(ministry_id: UUID) -> int:
        """省庁とその子孫全ての流出額合計を取得."""
        total = ministry_outflow.get(ministry_id, 0)
        for m in all_ministries:
            if m.parent_id == ministry_id:
                total += get_total_outflow(m.id)
        return total

    # 省庁間リンク（親 → 子）
    for ministry in sorted_ministries:
        if ministry.parent_id and ministry.parent_id in related_ministry_ids:
            child_total = get_total_outflow(ministry.id)
            if child_total > 0:
                links.append(
                    SankeyLinkSchema(
                        source=f"ministry-{ministry.parent_id}",
                        target=f"ministry-{ministry.id}",
                        value=child_total,
                    )
                )

    # 省庁 → 企業リンク（末端省庁のみ）
    for (ministry_id, company_id), amount in ministry_company_amounts.items():
        if company_id not in top_company_ids:
            continue

        # 子省庁を持たない省庁（末端）のみ企業へリンク
        has_children = any(
            m.parent_id == ministry_id for m in all_ministries
            if m.id in related_ministry_ids
        )

        if not has_children:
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
def get_stats(request):
    """全体統計を取得."""
    contract_stats = Contract.objects.aggregate(
        total_contracts=Count("id"),
        total_amount=Sum("amount"),
    )

    # 年度別統計
    year_stats = (
        Contract.objects.values("fiscal_year")
        .annotate(
            contract_count=Count("id"),
            total_amount=Sum("amount"),
        )
        .order_by("-fiscal_year")
    )

    return {
        "total_contracts": contract_stats["total_contracts"] or 0,
        "total_amount": contract_stats["total_amount"] or 0,
        "total_companies": Company.objects.count(),
        "total_ministries": Ministry.objects.count(),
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
