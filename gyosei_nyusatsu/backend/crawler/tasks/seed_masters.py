"""
seed_masters.py - マスターデータ投入タスク

府省・入札方式のマスターデータをJSONファイルから読み込み、
PostgreSQLデータベースに投入するタスク。

処理フロー: 初期セットアップ時に1回実行
crawlerの他のタスクを実行する前に、このタスクでマスターデータを投入する。

主な関数:
- seed_ministries(): 府省マスタを投入
- seed_bid_types(): 入札方式マスタを投入
- seed_all(): 全マスターデータを投入
"""

import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from psycopg2.extensions import connection, cursor

from db import get_connection

SEEDS_DIR: Path = Path(__file__).parent.parent / "data" / "seeds"


def _load_seed_file(filename: str) -> list[dict[str, Any]]:
    """シードファイルを読み込む。

    Args:
        filename: 読み込むJSONファイル名。

    Returns:
        シードデータのリスト。
    """
    seed_path: Path = SEEDS_DIR / filename
    with open(seed_path, "r", encoding="utf-8") as f:
        data: list[dict[str, Any]] = json.load(f)
        return data


def seed_ministries() -> dict[str, int]:
    """府省マスタを投入する。

    既存のレコードはcodeで検索し、存在すれば名前と親を更新、
    存在しなければ新規作成する（UPSERT）。
    親子関係は2パスで処理：1パス目でレコード作成、2パス目で親を設定。

    Returns:
        処理結果を含む辞書。キーは "inserted"（新規登録件数）、
        "updated"（更新件数）。
    """
    print("[seed] 府省マスタ投入中...")
    records: list[dict[str, Any]] = _load_seed_file("ministries.json")

    inserted: int = 0
    updated: int = 0

    conn: connection
    with get_connection() as conn:
        cur: cursor
        with conn.cursor() as cur:
            # 1パス目: レコード作成（親なしで）
            record: dict[str, Any]
            for record in records:
                code: str = record["code"]
                name: str = record["name"]

                # 既存チェック
                cur.execute(
                    "SELECT id FROM ministries WHERE code = %s",
                    (code,)
                )
                row: tuple[Any, ...] | None = cur.fetchone()

                if row:
                    # 更新（親は2パス目で）
                    cur.execute(
                        "UPDATE ministries SET name = %s, updated_at = %s WHERE code = %s",
                        (name, datetime.now(), code)
                    )
                    updated += 1
                else:
                    # 新規作成（親は2パス目で）
                    ministry_id: str = str(uuid.uuid4())
                    cur.execute(
                        """
                        INSERT INTO ministries (id, code, name, created_at, updated_at)
                        VALUES (%s, %s, %s, %s, %s)
                        """,
                        (ministry_id, code, name, datetime.now(), datetime.now())
                    )
                    inserted += 1

            # 2パス目: 親子関係を設定
            for record in records:
                code = record["code"]
                parent_code: str | None = record.get("parent_code")

                if parent_code:
                    cur.execute(
                        """
                        UPDATE ministries
                        SET parent_id = (SELECT id FROM ministries WHERE code = %s),
                            updated_at = %s
                        WHERE code = %s
                        """,
                        (parent_code, datetime.now(), code)
                    )

        conn.commit()

    print(f"[seed] 府省マスタ完了: 新規={inserted}, 更新={updated}")
    return {"inserted": inserted, "updated": updated}


def seed_bid_types() -> dict[str, int]:
    """入札方式マスタを投入する。

    既存のレコードはcodeで検索し、存在すれば名前を更新、
    存在しなければ新規作成する（UPSERT）。

    Returns:
        処理結果を含む辞書。キーは "inserted"（新規登録件数）、
        "updated"（更新件数）。
    """
    print("[seed] 入札方式マスタ投入中...")
    records: list[dict[str, Any]] = _load_seed_file("bid_types.json")

    inserted: int = 0
    updated: int = 0

    conn: connection
    with get_connection() as conn:
        cur: cursor
        with conn.cursor() as cur:
            record: dict[str, Any]
            for record in records:
                code: str = record["code"]
                name: str = record["name"]

                # 既存チェック
                cur.execute(
                    "SELECT id FROM bid_types WHERE code = %s",
                    (code,)
                )
                row: tuple[Any, ...] | None = cur.fetchone()

                if row:
                    # 更新
                    cur.execute(
                        "UPDATE bid_types SET name = %s WHERE code = %s",
                        (name, code)
                    )
                    updated += 1
                else:
                    # 新規作成
                    bid_type_id: str = str(uuid.uuid4())
                    cur.execute(
                        "INSERT INTO bid_types (id, code, name) VALUES (%s, %s, %s)",
                        (bid_type_id, code, name)
                    )
                    inserted += 1

        conn.commit()

    print(f"[seed] 入札方式マスタ完了: 新規={inserted}, 更新={updated}")
    return {"inserted": inserted, "updated": updated}


def seed_all() -> dict[str, dict[str, int]]:
    """全マスターデータを投入する。

    Returns:
        処理結果を含む辞書。キーは "ministries"、"bid_types"。
    """
    print("[seed] マスターデータ投入開始")

    ministries_result: dict[str, int] = seed_ministries()
    bid_types_result: dict[str, int] = seed_bid_types()

    print("[seed] マスターデータ投入完了")
    return {
        "ministries": ministries_result,
        "bid_types": bid_types_result,
    }
