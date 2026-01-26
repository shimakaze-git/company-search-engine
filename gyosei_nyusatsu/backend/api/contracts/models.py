import uuid

from django.db import models


class Ministry(models.Model):
    """府省マスタ"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField("府省コード", max_length=10, unique=True)
    name = models.CharField("府省名", max_length=100)
    parent = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="children",
        verbose_name="親府省",
    )
    created_at = models.DateTimeField("作成日時", auto_now_add=True)
    updated_at = models.DateTimeField("更新日時", auto_now=True)

    class Meta:
        db_table = "ministries"
        verbose_name = "府省"
        verbose_name_plural = "府省"

    def __str__(self):
        return self.name


class Company(models.Model):
    """企業マスタ"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    corporate_number = models.CharField("法人番号", max_length=13, unique=True)
    name = models.CharField("企業名", max_length=200)
    address = models.CharField("所在地", max_length=500, blank=True, null=True)
    capital = models.BigIntegerField("資本金", blank=True, null=True)
    parent_company = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="subsidiaries",
        verbose_name="親会社",
    )
    created_at = models.DateTimeField("作成日時", auto_now_add=True)
    updated_at = models.DateTimeField("更新日時", auto_now=True)

    class Meta:
        db_table = "companies"
        verbose_name = "企業"
        verbose_name_plural = "企業"

    def __str__(self):
        return self.name


class BidType(models.Model):
    """入札方式マスタ"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField("入札方式コード", max_length=10, unique=True)
    name = models.CharField("入札方式名", max_length=100)
    is_revenue = models.BooleanField(
        "国の収入フラグ",
        default=False,
        help_text="True: 国の収入（最高価格入札など）、False: 国の支出（通常の入札）",
    )

    class Meta:
        db_table = "bid_types"
        verbose_name = "入札方式"
        verbose_name_plural = "入札方式"

    def __str__(self):
        return self.name


class Contract(models.Model):
    """契約データ"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    source_id = models.CharField("調達案件番号", max_length=30, unique=True)
    ministry = models.ForeignKey(
        Ministry,
        on_delete=models.PROTECT,
        related_name="contracts",
        verbose_name="発注府省",
    )
    company = models.ForeignKey(
        Company,
        on_delete=models.PROTECT,
        related_name="contracts",
        verbose_name="落札企業",
    )
    bid_type = models.ForeignKey(
        BidType,
        on_delete=models.PROTECT,
        related_name="contracts",
        verbose_name="入札方式",
    )
    title = models.CharField("調達案件名称", max_length=500)
    amount = models.BigIntegerField("落札価格")
    expected_price = models.BigIntegerField("予定価格", blank=True, null=True)
    contract_date = models.DateField("落札決定日")
    fiscal_year = models.SmallIntegerField("年度")
    is_revenue = models.BooleanField(
        "国の収入フラグ",
        default=False,
        help_text="True: 国の収入（最高価格入札など）、False: 国の支出（通常の入札）",
    )
    created_at = models.DateTimeField("作成日時", auto_now_add=True)

    class Meta:
        db_table = "contracts"
        verbose_name = "契約"
        verbose_name_plural = "契約"
        indexes = [
            models.Index(fields=["is_revenue"]),
        ]

    def __str__(self):
        return self.title


class MinistryCompanySummary(models.Model):
    """集計テーブル（サンキーダイアグラム用）"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    fiscal_year = models.SmallIntegerField("年度")
    month = models.SmallIntegerField("月")
    ministry = models.ForeignKey(
        Ministry,
        on_delete=models.CASCADE,
        related_name="summaries",
        verbose_name="府省",
    )
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="summaries",
        verbose_name="企業",
    )
    total_amount = models.BigIntegerField("合計金額")
    contract_count = models.IntegerField("契約件数")
    is_revenue = models.BooleanField(
        "国の収入フラグ",
        default=False,
        help_text="True: 国の収入（最高価格入札など）、False: 国の支出（通常の入札）",
    )
    updated_at = models.DateTimeField("更新日時", auto_now=True)

    class Meta:
        db_table = "ministry_company_summaries"
        verbose_name = "府省企業集計"
        verbose_name_plural = "府省企業集計"
        indexes = [
            models.Index(fields=["fiscal_year", "month", "ministry"]),
            models.Index(fields=["fiscal_year", "month", "company"]),
            models.Index(fields=["fiscal_year", "month", "-total_amount"]),
            models.Index(fields=["is_revenue"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["fiscal_year", "month", "ministry", "company", "is_revenue"],
                name="unique_fiscal_month_ministry_company_revenue",
            )
        ]

    def __str__(self):
        return f"{self.fiscal_year}/{self.month:02d} {self.ministry} -> {self.company}"


class CrawlLog(models.Model):
    """クロールログ"""

    class Status(models.TextChoices):
        RUNNING = "running", "実行中"
        SUCCESS = "success", "成功"
        FAILED = "failed", "失敗"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    started_at = models.DateTimeField("開始日時")
    finished_at = models.DateTimeField("終了日時", blank=True, null=True)
    status = models.CharField("ステータス", max_length=20, choices=Status.choices)
    records_fetched = models.IntegerField("取得件数", blank=True, null=True)
    records_inserted = models.IntegerField("新規登録件数", blank=True, null=True)
    error_message = models.TextField("エラー内容", blank=True, null=True)

    class Meta:
        db_table = "crawl_logs"
        verbose_name = "クロールログ"
        verbose_name_plural = "クロールログ"

    def __str__(self):
        return f"{self.started_at} - {self.status}"
