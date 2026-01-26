"""
update_summaries.py - 集計テーブル更新タスク

contractsテーブルのデータを集計し、ministry_company_summariesテーブルを更新する。
サンキーダイアグラム表示用に「年度×月×府省×企業」の合計金額・契約件数を事前計算する。

処理フロー: Step 3
import_contracts.pyでデータ投入後に実行される。

主な関数:
- update_summaries(): 指定年度（または全年度）の集計を更新
- update_summaries_for_recent_years(): 直近N年度分の集計を更新
"""

from datetime import date, datetime

from psycopg2.extensions import connection, cursor

from db import get_connection


def update_summaries(fiscal_year: int | None = None) -> dict[str, int]:
    """集計テーブルを更新する。

    対象年度のサマリーを削除し、contractsテーブルから再集計してINSERTする。
    年度×月×府省×企業の単位で集計する。

    Args:
        fiscal_year: 更新対象年度。Noneの場合は全年度を対象とする。

    Returns:
        処理結果を含む辞書。キーは "updated"（更新件数）。
    """
    print(f"[summary] 集計テーブル更新中... (年度: {fiscal_year or '全年度'})")

    conn: connection
    with get_connection() as conn:
        cur: cursor
        with conn.cursor() as cur:
            # 対象年度のサマリーを削除
            if fiscal_year:
                cur.execute(
                    "DELETE FROM ministry_company_summaries WHERE fiscal_year = %s",
                    (fiscal_year,)
                )
            else:
                cur.execute("DELETE FROM ministry_company_summaries")

            # 集計してINSERT（月別、is_revenueも考慮）
            if fiscal_year:
                cur.execute(
                    """
                    INSERT INTO ministry_company_summaries
                    (id, fiscal_year, month, ministry_id, company_id, total_amount, contract_count, is_revenue, updated_at)
                    SELECT
                        gen_random_uuid(),
                        fiscal_year,
                        EXTRACT(MONTH FROM contract_date)::smallint,
                        ministry_id,
                        company_id,
                        SUM(amount),
                        COUNT(*),
                        is_revenue,
                        %s
                    FROM contracts
                    WHERE fiscal_year = %s
                    GROUP BY fiscal_year, EXTRACT(MONTH FROM contract_date), ministry_id, company_id, is_revenue
                    """,
                    (datetime.now(), fiscal_year)
                )
            else:
                cur.execute(
                    """
                    INSERT INTO ministry_company_summaries
                    (id, fiscal_year, month, ministry_id, company_id, total_amount, contract_count, is_revenue, updated_at)
                    SELECT
                        gen_random_uuid(),
                        fiscal_year,
                        EXTRACT(MONTH FROM contract_date)::smallint,
                        ministry_id,
                        company_id,
                        SUM(amount),
                        COUNT(*),
                        is_revenue,
                        %s
                    FROM contracts
                    GROUP BY fiscal_year, EXTRACT(MONTH FROM contract_date), ministry_id, company_id, is_revenue
                    """,
                    (datetime.now(),)
                )

            updated: int = cur.rowcount

        conn.commit()

    print(f"[summary] 完了: {updated}件の集計レコードを作成")
    return {"updated": updated}


def update_summaries_for_recent_years(years: int = 3) -> dict[str, int]:
    """直近N年度分の集計を更新する。

    Args:
        years: 更新する年数。デフォルトは3年。

    Returns:
        処理結果を含む辞書。キーは "total_updated"（合計更新件数）。
    """
    current_year: int = date.today().year
    current_month: int = date.today().month

    # 現在の年度を算出（4月始まり）
    current_fiscal_year: int
    if current_month >= 4:
        current_fiscal_year = current_year
    else:
        current_fiscal_year = current_year - 1

    total_updated: int = 0
    i: int
    for i in range(years):
        fiscal_year: int = current_fiscal_year - i
        result: dict[str, int] = update_summaries(fiscal_year)
        total_updated += result["updated"]

    return {"total_updated": total_updated}
