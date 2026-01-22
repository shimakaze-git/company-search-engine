"""
procurement_portal.py - 調達ポータルAPIクライアント

政府調達ポータル（https://www.p-portal.go.jp）から
落札実績データ（JSON形式）を取得するHTTPクライアント。

APIエンドポイント:
- 月次全件: successful_bid_record_info_all_YYYYMM.json
- 日次差分: successful_bid_record_info_diff_YYYYMMDD.json

主な関数:
- fetch_monthly_data(): 指定年月のデータを取得
- fetch_fiscal_year_data(): 指定年度のデータを取得（4月〜翌3月）
- fetch_diff_data(): 指定日の差分データを取得
- fetch_yesterday_diff(): 前日の差分データを取得
"""

from datetime import date, timedelta
from typing import Any

import httpx

BASE_URL: str = "https://api.p-portal.go.jp/pps-web-biz/UAB03/OAB0302"


def _build_url(filename: str) -> str:
    """APIのURLを構築する。

    Args:
        filename: 取得するJSONファイル名。

    Returns:
        完全なAPIエンドポイントURL。
    """
    return f"{BASE_URL}?fileversion=v001&filename={filename}"


def fetch_monthly_data(year: int, month: int, timeout: float = 300.0) -> list[dict[str, Any]]:
    """指定年月の全件データを取得する。

    Args:
        year: 年（例: 2025）。
        month: 月（1-12）。
        timeout: タイムアウト秒数。

    Returns:
        落札実績情報のリスト。
    """
    year_month: str = f"{year:04d}{month:02d}"
    filename: str = f"successful_bid_record_info_all_{year_month}.json"
    url: str = _build_url(filename)

    client: httpx.Client
    with httpx.Client(timeout=timeout) as client:
        response: httpx.Response = client.get(url)
        response.raise_for_status()
        data: dict[str, Any] = response.json()
        return data.get("successfulBidRecordInfo", [])


def fetch_year_data(year: int, timeout: float = 300.0) -> list[dict[str, Any]]:
    """指定年の全件データを取得する（1月〜12月）。

    Args:
        year: 年（例: 2025）。
        timeout: タイムアウト秒数。

    Returns:
        落札実績情報のリスト（全月分を結合）。
    """
    all_records: list[dict[str, Any]] = []
    month: int
    for month in range(1, 13):
        try:
            records: list[dict[str, Any]] = fetch_monthly_data(year, month, timeout)
            all_records.extend(records)
            print(f"  {year}/{month:02d}: {len(records)}件")
        except httpx.HTTPStatusError as e:
            if e.response.status_code in (400, 404):
                print(f"  {year}/{month:02d}: データなし（スキップ）")
            else:
                raise
    return all_records


def fetch_fiscal_year_data(fiscal_year: int, timeout: float = 300.0) -> list[dict[str, Any]]:
    """指定年度の全件データを取得する（4月〜翌3月）。

    Args:
        fiscal_year: 年度（例: 2025 → 2025年4月〜2026年3月）。
        timeout: タイムアウト秒数。

    Returns:
        落札実績情報のリスト。
    """
    all_records: list[dict[str, Any]] = []
    month: int
    records: list[dict[str, Any]]

    # 4月〜12月
    for month in range(4, 13):
        try:
            records = fetch_monthly_data(fiscal_year, month, timeout)
            all_records.extend(records)
            print(f"  {fiscal_year}/{month:02d}: {len(records)}件")
        except httpx.HTTPStatusError as e:
            if e.response.status_code in (400, 404):
                print(f"  {fiscal_year}/{month:02d}: データなし（スキップ）")
            else:
                raise

    # 翌年1月〜3月
    next_year: int = fiscal_year + 1
    for month in range(1, 4):
        try:
            records = fetch_monthly_data(next_year, month, timeout)
            all_records.extend(records)
            print(f"  {next_year}/{month:02d}: {len(records)}件")
        except httpx.HTTPStatusError as e:
            if e.response.status_code in (400, 404):
                print(f"  {next_year}/{month:02d}: データなし（スキップ）")
            else:
                raise

    return all_records


def fetch_diff_data(target_date: date, timeout: float = 60.0) -> list[dict[str, Any]]:
    """指定日の差分データを取得する。

    Args:
        target_date: 対象日。
        timeout: タイムアウト秒数。

    Returns:
        落札実績情報のリスト。
    """
    date_str: str = target_date.strftime("%Y%m%d")
    filename: str = f"successful_bid_record_info_diff_{date_str}.json"
    url: str = _build_url(filename)

    client: httpx.Client
    with httpx.Client(timeout=timeout) as client:
        response: httpx.Response = client.get(url)
        response.raise_for_status()
        data: dict[str, Any] = response.json()
        return data.get("successfulBidRecordInfo", [])


def fetch_yesterday_diff(timeout: float = 60.0) -> list[dict[str, Any]]:
    """前日の差分データを取得する。

    Args:
        timeout: タイムアウト秒数。

    Returns:
        落札実績情報のリスト。
    """
    yesterday: date = date.today() - timedelta(days=1)
    return fetch_diff_data(yesterday, timeout)
