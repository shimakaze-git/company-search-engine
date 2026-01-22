"""
main.py - CLIエントリポイント

crawlerの各タスクを実行するためのコマンドラインインターフェース。
typerを使用してサブコマンドを提供する。

コマンド一覧:
- seed-masters: マスターデータ（府省・入札方式）を投入
- fetch-monthly: 指定年月のデータを取得
- fetch-fiscal: 指定年度のデータを取得（4月〜翌3月）
- fetch-diff: 指定日の差分データを取得
- fetch-yesterday: 前日の差分データを取得
- import-data: JSONファイルをDBにインポート
- update-summary: 集計テーブルを更新
- run-daily: 日次バッチ処理（差分取得→インポート→集計）
- init-data: 初期データ投入（複数年度分）
"""

import uuid
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Optional

import typer

from clients.procurement_portal import fetch_diff_data, fetch_fiscal_year_data
from db import execute_insert, get_connection
from tasks.fetch_data import (
    fetch_and_save_diff,
    fetch_and_save_fiscal_year,
    fetch_and_save_monthly,
    fetch_and_save_yesterday,
)
from tasks.import_contracts import import_json, import_records
from tasks.seed_masters import seed_all, seed_bid_types, seed_ministries
from tasks.update_summaries import update_summaries, update_summaries_for_recent_years

app = typer.Typer(help="gyosei_nyusatsu データクローラー")


def log_crawl_start() -> str:
    """クロールログを開始として記録"""
    crawl_id = str(uuid.uuid4())
    execute_insert(
        """
        INSERT INTO crawl_logs (id, started_at, status)
        VALUES (%s, %s, %s)
        """,
        (crawl_id, datetime.now(), "running")
    )
    return crawl_id


def log_crawl_success(crawl_id: str, fetched: int, inserted: int) -> None:
    """クロールログを成功として更新"""
    execute_insert(
        """
        UPDATE crawl_logs
        SET finished_at = %s, status = %s, records_fetched = %s, records_inserted = %s
        WHERE id = %s
        """,
        (datetime.now(), "success", fetched, inserted, crawl_id)
    )


def log_crawl_failure(crawl_id: str, error_message: str) -> None:
    """クロールログを失敗として更新"""
    execute_insert(
        """
        UPDATE crawl_logs
        SET finished_at = %s, status = %s, error_message = %s
        WHERE id = %s
        """,
        (datetime.now(), "failed", error_message, crawl_id)
    )


@app.command()
def seed_masters():
    """マスターデータ（府省・入札方式）を投入"""
    result = seed_all()
    typer.echo(
        f"完了: 府省(新規={result['ministries']['inserted']}, 更新={result['ministries']['updated']}), "
        f"入札方式(新規={result['bid_types']['inserted']}, 更新={result['bid_types']['updated']})"
    )


@app.command()
def fetch_monthly(
    year: int = typer.Argument(..., help="年（例: 2025）"),
    month: int = typer.Argument(..., help="月（1-12）"),
):
    """指定年月のデータを取得"""
    json_path, count = fetch_and_save_monthly(year, month)
    typer.echo(f"保存完了: {json_path} ({count}件)")


@app.command()
def fetch_fiscal(fiscal_year: int = typer.Argument(..., help="年度（例: 2025）")):
    """指定年度のデータを取得（4月〜翌3月）"""
    json_path, count = fetch_and_save_fiscal_year(fiscal_year)
    typer.echo(f"保存完了: {json_path} ({count}件)")


@app.command()
def fetch_diff(target_date: str = typer.Argument(..., help="取得する日付（YYYYMMDD形式）")):
    """指定日の差分データを取得"""
    dt = datetime.strptime(target_date, "%Y%m%d").date()
    json_path, count = fetch_and_save_diff(dt)
    typer.echo(f"保存完了: {json_path} ({count}件)")


@app.command()
def fetch_yesterday():
    """前日の差分データを取得"""
    json_path, count = fetch_and_save_yesterday()
    typer.echo(f"保存完了: {json_path} ({count}件)")


@app.command()
def import_data(json_path: str = typer.Argument(..., help="インポートするJSONファイルのパス")):
    """JSONファイルをDBにインポート"""
    result = import_json(Path(json_path))
    typer.echo(f"完了: 新規={result['inserted']}, スキップ={result['skipped']}")


@app.command()
def update_summary(
    fiscal_year: Optional[int] = typer.Option(None, "--year", "-y", help="更新する年度（指定なしで全年度）")
):
    """集計テーブルを更新"""
    result = update_summaries(fiscal_year)
    typer.echo(f"完了: {result['updated']}件の集計レコードを作成")


@app.command()
def run_daily():
    """日次バッチ処理を実行"""
    crawl_id = log_crawl_start()
    typer.echo("日次バッチ処理を開始...")

    try:
        # 1. 前日の差分データを取得
        typer.echo("Step 1/3: 差分データ取得")
        yesterday = date.today() - timedelta(days=1)
        records = fetch_diff_data(yesterday)
        typer.echo(f"  取得件数: {len(records)}件")

        # 2. DBにインポート
        typer.echo("Step 2/3: データインポート")
        result = import_records(records)

        # 3. 集計テーブル更新（直近3年分）
        typer.echo("Step 3/3: 集計テーブル更新")
        update_summaries_for_recent_years(3)

        # ログ更新
        log_crawl_success(crawl_id, result["total"], result["inserted"])
        typer.echo("日次バッチ処理が完了しました")

    except Exception as e:
        log_crawl_failure(crawl_id, str(e))
        typer.echo(f"エラーが発生しました: {e}", err=True)
        raise typer.Exit(1)


@app.command()
def init_data(
    start_year: int = typer.Option(2023, "--start", "-s", help="開始年度"),
    end_year: int = typer.Option(2025, "--end", "-e", help="終了年度"),
):
    """初期データを投入（複数年度の全件データ）"""
    crawl_id = log_crawl_start()
    typer.echo(f"初期データ投入を開始... ({start_year}〜{end_year}年度)")

    total_inserted = 0
    total_fetched = 0

    try:
        for year in range(start_year, end_year + 1):
            typer.echo(f"\n--- {year}年度 ---")

            # 年度データ取得
            typer.echo(f"[{year}] データ取得中...")
            records = fetch_fiscal_year_data(year)
            total_fetched += len(records)

            # インポート
            typer.echo(f"[{year}] インポート中...")
            result = import_records(records)
            total_inserted += result["inserted"]

        # 集計テーブル更新
        typer.echo("\n集計テーブル更新中...")
        update_summaries()

        log_crawl_success(crawl_id, total_fetched, total_inserted)
        typer.echo(f"\n初期データ投入が完了しました (合計: {total_inserted}件)")

    except Exception as e:
        log_crawl_failure(crawl_id, str(e))
        typer.echo(f"エラーが発生しました: {e}", err=True)
        raise typer.Exit(1)


if __name__ == "__main__":
    app()
