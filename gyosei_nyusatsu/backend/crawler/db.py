"""
db.py - データベース接続・操作

PostgreSQLへの接続とSQL実行を行うユーティリティモジュール。
psycopg2を使用した生SQL実行を提供する。

主な関数:
- get_connection(): DB接続を取得するコンテキストマネージャ
- execute_query(): SELECTクエリを実行して結果を返す
- execute_insert(): INSERT/UPDATE/DELETEクエリを実行
- execute_many(): 複数行を一括INSERT
"""

from contextlib import contextmanager
from typing import Generator

import psycopg2
from psycopg2.extensions import connection

from config import config


@contextmanager
def get_connection() -> Generator[connection, None, None]:
    """データベース接続を取得するコンテキストマネージャ"""
    conn = psycopg2.connect(config.db_connection_string)
    try:
        yield conn
    finally:
        conn.close()


def execute_query(query: str, params: tuple = None) -> list:
    """SELECTクエリを実行して結果を返す"""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)
            return cur.fetchall()


def execute_insert(query: str, params: tuple = None) -> None:
    """INSERT/UPDATE/DELETEクエリを実行"""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)
        conn.commit()


def execute_many(query: str, params_list: list[tuple]) -> None:
    """複数行を一括INSERT"""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.executemany(query, params_list)
        conn.commit()
