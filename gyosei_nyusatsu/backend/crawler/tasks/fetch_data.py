"""
fetch_data.py - データ取得タスク

調達ポータルからJSONデータを取得し、ローカルファイルに保存するタスク。
procurement_portal.pyのクライアントを使用してAPIを呼び出す。

処理フロー: Step 1
日次バッチおよび初期データ投入の最初のステップとして実行される。

主な関数:
- fetch_and_save_monthly(): 指定年月のデータを取得して保存
- fetch_and_save_fiscal_year(): 指定年度のデータを取得して保存
- fetch_and_save_diff(): 指定日の差分データを取得して保存
- fetch_and_save_yesterday(): 前日の差分データを取得して保存
"""

import json
from datetime import date, timedelta
from pathlib import Path
from typing import Any

from clients.procurement_portal import (
    fetch_diff_data,
    fetch_fiscal_year_data,
    fetch_monthly_data,
    fetch_year_data,
)
from config import config


def _save_json(records: list[dict[str, Any]], filename: str) -> Path:
    """JSONデータをファイルに保存する。

    Args:
        records: 保存するレコードのリスト。
        filename: 保存先のファイル名。

    Returns:
        保存したファイルのパス。
    """
    data_dir: Path = Path(config.data_dir)
    data_dir.mkdir(parents=True, exist_ok=True)

    json_path: Path = data_dir / filename
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False, indent=2)

    return json_path


def fetch_and_save_monthly(year: int, month: int) -> tuple[Path, int]:
    """指定年月のデータを取得して保存する。

    Args:
        year: 取得対象の年（例: 2025）。
        month: 取得対象の月（1-12）。

    Returns:
        保存したファイルのパスと取得件数のタプル。
    """
    print(f"[fetch] 月次データ取得中: {year}/{month:02d}...")
    records: list[dict[str, Any]] = fetch_monthly_data(year, month)

    filename: str = f"monthly_{year}{month:02d}.json"
    json_path: Path = _save_json(records, filename)

    print(f"[fetch] 保存完了: {json_path} ({len(records)}件)")
    return json_path, len(records)


def fetch_and_save_fiscal_year(fiscal_year: int) -> tuple[Path, int]:
    """指定年度のデータを取得して保存する（4月〜翌3月）。

    Args:
        fiscal_year: 取得対象の年度（例: 2025）。

    Returns:
        保存したファイルのパスと取得件数のタプル。
    """
    print(f"[fetch] 年度データ取得中: {fiscal_year}年度...")
    records: list[dict[str, Any]] = fetch_fiscal_year_data(fiscal_year)

    filename: str = f"fiscal_{fiscal_year}.json"
    json_path: Path = _save_json(records, filename)

    print(f"[fetch] 保存完了: {json_path} ({len(records)}件)")
    return json_path, len(records)


def fetch_and_save_diff(target_date: date) -> tuple[Path, int]:
    """指定日の差分データを取得して保存する。

    Args:
        target_date: 取得対象の日付。

    Returns:
        保存したファイルのパスと取得件数のタプル。
    """
    date_str: str = target_date.strftime("%Y%m%d")
    print(f"[fetch] 差分データ取得中: {date_str}...")

    records: list[dict[str, Any]] = fetch_diff_data(target_date)

    filename: str = f"diff_{date_str}.json"
    json_path: Path = _save_json(records, filename)

    print(f"[fetch] 保存完了: {json_path} ({len(records)}件)")
    return json_path, len(records)


def fetch_and_save_yesterday() -> tuple[Path, int]:
    """前日の差分データを取得して保存する。

    Returns:
        保存したファイルのパスと取得件数のタプル。
    """
    yesterday: date = date.today() - timedelta(days=1)
    return fetch_and_save_diff(yesterday)
