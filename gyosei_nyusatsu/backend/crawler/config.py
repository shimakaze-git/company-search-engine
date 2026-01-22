"""
config.py - 設定管理

環境変数から設定値を読み込み、アプリケーション全体で使用する設定を提供する。
.envファイルからの読み込みにも対応。

設定項目:
- DB接続情報（DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT）
- 調達ポータルAPI URL
- データ保存ディレクトリ
"""

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass
class Config:
    # Database
    db_name: str = os.getenv("DB_NAME", "gyosei_nyusatsu")
    db_user: str = os.getenv("DB_USER", "postgres")
    db_password: str = os.getenv("DB_PASSWORD", "postgres")
    db_host: str = os.getenv("DB_HOST", "localhost")
    db_port: str = os.getenv("DB_PORT", "5430")

    # Procurement Portal
    procurement_portal_url: str = "https://www.p-portal.go.jp/pps-web-biz/UAB02/OAB0201"

    # Data directory
    data_dir: str = os.getenv("DATA_DIR", "data")

    @property
    def db_connection_string(self) -> str:
        return f"host={self.db_host} port={self.db_port} dbname={self.db_name} user={self.db_user} password={self.db_password}"


config = Config()
