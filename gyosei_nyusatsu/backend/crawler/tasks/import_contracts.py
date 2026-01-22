"""
import_contracts.py - データインポートタスク

取得したJSONデータをパースし、PostgreSQLデータベースに投入するタスク。
府省・入札方式・企業のマスタデータを自動作成しながら、契約データを登録する。

処理フロー: Step 2
fetch_data.pyでデータ取得後に実行される。

主な関数:
- import_records(): レコードリストをDBにインポート
- import_json(): JSONファイルを読み込んでDBにインポート
- ensure_ministry(): 府省マスタの存在確認・作成
- ensure_company(): 企業マスタの存在確認・作成
- ensure_bid_type(): 入札方式マスタの存在確認・作成
"""

import json
import uuid
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

from psycopg2.extensions import connection, cursor

from db import get_connection


def _get_fiscal_year(contract_date: date) -> int:
    """契約日から年度を算出する（4月始まり）。

    Args:
        contract_date: 契約日。

    Returns:
        年度（例: 2025年5月なら2025、2026年2月なら2025）。
    """
    if contract_date.month >= 4:
        return contract_date.year
    else:
        return contract_date.year - 1


def _load_json(json_path: Path) -> list[dict[str, Any]]:
    """JSONファイルを読み込んでリストを返す。

    Args:
        json_path: 読み込むJSONファイルのパス。

    Returns:
        JSONファイルの内容（レコードのリスト）。
    """
    with open(json_path, "r", encoding="utf-8") as f:
        data: list[dict[str, Any]] = json.load(f)
        return data


def _ensure_ministry(conn: connection, code: str) -> str:
    """府省が存在しなければ作成し、IDを返す。

    Args:
        conn: データベース接続。
        code: 府省コード。

    Returns:
        府省のUUID。
    """
    cur: cursor
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id FROM ministries WHERE code = %s",
            (code,)
        )
        row: tuple[Any, ...] | None = cur.fetchone()
        if row:
            return str(row[0])

        # 新規作成（名前は後でマスタデータで更新）
        ministry_id: str = str(uuid.uuid4())
        cur.execute(
            "INSERT INTO ministries (id, code, name, created_at, updated_at) VALUES (%s, %s, %s, %s, %s)",
            (ministry_id, code, f"府省_{code}", datetime.now(), datetime.now())
        )
        return ministry_id


def _ensure_bid_type(conn: connection, code: str) -> str:
    """入札方式が存在しなければ作成し、IDを返す。

    Args:
        conn: データベース接続。
        code: 入札方式コード。

    Returns:
        入札方式のUUID。
    """
    cur: cursor
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id FROM bid_types WHERE code = %s",
            (code,)
        )
        row: tuple[Any, ...] | None = cur.fetchone()
        if row:
            return str(row[0])

        # 新規作成（名前は後でマスタデータで更新）
        bid_type_id: str = str(uuid.uuid4())
        cur.execute(
            "INSERT INTO bid_types (id, code, name) VALUES (%s, %s, %s)",
            (bid_type_id, code, f"入札方式_{code}")
        )
        return bid_type_id


def _ensure_company(conn: connection, corporate_number: str | None, name: str) -> str:
    """企業が存在しなければ作成し、IDを返す。

    Args:
        conn: データベース接続。
        corporate_number: 法人番号（Noneの場合あり）。
        name: 企業名。

    Returns:
        企業のUUID。
    """
    # 法人番号が空の場合はNoneとして扱う
    if corporate_number is not None and corporate_number.strip() == "":
        corporate_number = None

    cur: cursor
    with conn.cursor() as cur:
        if corporate_number:
            cur.execute(
                "SELECT id FROM companies WHERE corporate_number = %s",
                (corporate_number,)
            )
            row: tuple[Any, ...] | None = cur.fetchone()
            if row:
                return str(row[0])

        # 新規作成
        company_id: str = str(uuid.uuid4())
        cur.execute(
            """
            INSERT INTO companies (id, corporate_number, name, created_at, updated_at)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (company_id, corporate_number, name, datetime.now(), datetime.now())
        )
        return company_id


def _contract_exists(conn: connection, source_id: str) -> bool:
    """契約が既に存在するかチェックする。

    Args:
        conn: データベース接続。
        source_id: 調達案件番号。

    Returns:
        契約が存在すればTrue、存在しなければFalse。
    """
    cur: cursor
    with conn.cursor() as cur:
        cur.execute(
            "SELECT 1 FROM contracts WHERE source_id = %s",
            (source_id,)
        )
        return cur.fetchone() is not None


def import_records(records: list[dict[str, Any]]) -> dict[str, int]:
    """レコードリストをDBにインポートする。

    Args:
        records: 落札実績情報のリスト。

    Returns:
        処理結果を含む辞書。キーは "total"（総件数）、"inserted"（新規登録件数）、
        "skipped"（スキップ件数）。
    """
    total: int = len(records)
    inserted: int = 0
    skipped: int = 0

    print(f"[import] {total}件のレコードを処理中...")

    with get_connection() as conn:
        # キャッシュ用辞書
        ministry_cache: dict[str, str] = {}
        bid_type_cache: dict[str, str] = {}
        company_cache: dict[str, str] = {}

        idx: int
        record: dict[str, Any]
        for idx, record in enumerate(records):
            source_id: str = record["procurementItemNo"]

            # 重複チェック
            if _contract_exists(conn, source_id):
                skipped += 1
                continue

            # 府省
            ministry_code: str = record["ministryCd"]
            if ministry_code not in ministry_cache:
                ministry_cache[ministry_code] = _ensure_ministry(conn, ministry_code)
            ministry_id: str = ministry_cache[ministry_code]

            # 入札方式
            bid_type_code: str = record["biddingMethodCd"]
            if bid_type_code not in bid_type_cache:
                bid_type_cache[bid_type_code] = _ensure_bid_type(conn, bid_type_code)
            bid_type_id: str = bid_type_cache[bid_type_code]

            # 企業
            corporate_number: str | None = record.get("corporationNo")
            company_name: str = record["tradeNameKanji"]
            cache_key: str = corporate_number if corporate_number else f"name:{company_name}"
            if cache_key not in company_cache:
                company_cache[cache_key] = _ensure_company(conn, corporate_number, company_name)
            company_id: str = company_cache[cache_key]

            # 契約日・年度
            contract_date: date = datetime.strptime(record["successfulBidDate"], "%Y-%m-%d").date()
            fiscal_year: int = _get_fiscal_year(contract_date)

            # 落札価格（小数点以下切り捨て）
            amount: int = int(Decimal(str(record["successfulBidPrice"])))

            # 契約登録
            contract_id: str = str(uuid.uuid4())
            cur: cursor
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO contracts
                    (id, source_id, ministry_id, company_id, bid_type_id, title, amount, contract_date, fiscal_year, created_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        contract_id,
                        source_id,
                        ministry_id,
                        company_id,
                        bid_type_id,
                        record["procurementItemNm"],
                        amount,
                        contract_date,
                        fiscal_year,
                        datetime.now(),
                    )
                )

            inserted += 1

            # 進捗表示
            if (idx + 1) % 1000 == 0:
                print(f"[import] {idx + 1}/{total} 処理完了")
                conn.commit()

        conn.commit()

    print(f"[import] 完了: 新規={inserted}, スキップ={skipped}, 合計={total}")
    return {"total": total, "inserted": inserted, "skipped": skipped}


def import_json(json_path: Path) -> dict[str, int]:
    """JSONファイルをDBにインポートする。

    Args:
        json_path: インポートするJSONファイルのパス。

    Returns:
        処理結果を含む辞書。キーは "total"（総件数）、"inserted"（新規登録件数）、
        "skipped"（スキップ件数）。
    """
    print(f"[import] JSONファイル読み込み中: {json_path}")
    records: list[dict[str, Any]] = _load_json(json_path)
    return import_records(records)
