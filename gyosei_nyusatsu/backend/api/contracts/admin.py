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
    list_display = ("code", "name")
    search_fields = ("code", "name")
    ordering = ("code",)


@admin.register(Contract)
class ContractAdmin(admin.ModelAdmin):
    list_display = (
        "source_id",
        "title",
        "ministry",
        "company",
        "bid_type",
        "amount",
        "contract_date",
        "fiscal_year",
    )
    search_fields = ("source_id", "title", "company__name")
    list_filter = ("ministry", "bid_type", "fiscal_year")
    date_hierarchy = "contract_date"
    ordering = ("-contract_date",)


@admin.register(MinistryCompanySummary)
class MinistryCompanySummaryAdmin(admin.ModelAdmin):
    list_display = (
        "fiscal_year",
        "month",
        "ministry",
        "company",
        "total_amount",
        "contract_count",
    )
    search_fields = ("ministry__name", "company__name")
    list_filter = ("fiscal_year", "month", "ministry")
    ordering = ("-fiscal_year", "-month", "-total_amount")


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
