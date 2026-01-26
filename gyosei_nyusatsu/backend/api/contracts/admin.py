from django.contrib import admin

from .models import (
    BidType,
    Company,
    Contract,
    CrawlLog,
    Ministry,
    MinistryCompanySummary,
)


@admin.register(Ministry)
class MinistryAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "parent", "created_at")
    search_fields = ("code", "name")
    list_filter = ("parent",)
    ordering = ("code",)


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ("corporate_number", "name", "address", "capital", "created_at")
    search_fields = ("corporate_number", "name")
    list_filter = ("parent_company",)
    ordering = ("name",)


@admin.register(BidType)
class BidTypeAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "is_revenue", "revenue_label")
    list_editable = ("is_revenue",)
    search_fields = ("code", "name")
    list_filter = ("is_revenue",)
    ordering = ("code",)

    @admin.display(description="収支区分")
    def revenue_label(self, obj):
        if obj.is_revenue:
            return "📥 国の収入"
        return "📤 国の支出"


@admin.register(Contract)
class ContractAdmin(admin.ModelAdmin):
    list_display = (
        "source_id",
        "title",
        "ministry",
        "company",
        "bid_type",
        "formatted_amount",
        "revenue_label",
        "contract_date",
        "fiscal_year",
    )
    search_fields = ("source_id", "title", "company__name")
    list_filter = ("is_revenue", "ministry", "bid_type", "fiscal_year")
    date_hierarchy = "contract_date"
    ordering = ("-contract_date",)

    @admin.display(description="金額")
    def formatted_amount(self, obj):
        if obj.amount >= 100000000:
            return f"¥{obj.amount / 100000000:.1f}億"
        elif obj.amount >= 10000:
            return f"¥{obj.amount / 10000:.0f}万"
        return f"¥{obj.amount:,}"

    @admin.display(description="収支")
    def revenue_label(self, obj):
        if obj.is_revenue:
            return "📥 収入"
        return "📤 支出"


@admin.register(MinistryCompanySummary)
class MinistryCompanySummaryAdmin(admin.ModelAdmin):
    list_display = (
        "fiscal_year",
        "month",
        "ministry",
        "company",
        "formatted_amount",
        "contract_count",
        "revenue_label",
    )
    search_fields = ("ministry__name", "company__name")
    list_filter = ("is_revenue", "fiscal_year", "month", "ministry")
    ordering = ("-fiscal_year", "-month", "-total_amount")

    @admin.display(description="合計金額")
    def formatted_amount(self, obj):
        if obj.total_amount >= 100000000:
            return f"¥{obj.total_amount / 100000000:.1f}億"
        elif obj.total_amount >= 10000:
            return f"¥{obj.total_amount / 10000:.0f}万"
        return f"¥{obj.total_amount:,}"

    @admin.display(description="収支")
    def revenue_label(self, obj):
        if obj.is_revenue:
            return "📥 収入"
        return "📤 支出"


@admin.register(CrawlLog)
class CrawlLogAdmin(admin.ModelAdmin):
    list_display = (
        "started_at",
        "finished_at",
        "status",
        "records_fetched",
        "records_inserted",
    )
    list_filter = ("status",)
    ordering = ("-started_at",)
