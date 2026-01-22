# gyosei_nyusatsu 仕様書

## 概要

中央省庁の公共調達データを可視化し、国から民間企業へのお金の流れを一般市民にわかりやすく伝えるWebサービス。

### 目的

- 公共調達の透明性向上
- 「どの企業が行政のどの案件を落札したか」を可視化
- 将来的には談合の兆候（落札率の異常値など）をグラフネットワークで検知・可視化

---

## データソース

### 調達ポータル

- URL: https://www.p-portal.go.jp/pps-web-biz/UAB02/OAB0201
- 形式: JSON
- 更新頻度: 日次
- 取得可能期間: 平成25年度〜現在
- 含まれる情報:
  - 発注省庁（52組織）
  - 落札企業（法人番号あり）
  - 落札金額
  - 案件名
  - 契約日

**APIエンドポイント**
```
# 全件データ（年度単位）
https://api.p-portal.go.jp/pps-web-biz/UAB03/OAB0302?fileversion=v001&filename=successful_bid_record_info_all_[YYYYMM].json

# 差分データ（日次）
https://api.p-portal.go.jp/pps-web-biz/UAB03/OAB0302?fileversion=v001&filename=successful_bid_record_info_diff_[YYYYMMDD].json
```

**JSONスキーマ**
| キー | 説明 |
|------|------|
| procurementItemNo | 調達案件番号 |
| procurementItemNm | 調達案件名称 |
| successfulBidDate | 落札決定日（YYYY-MM-DD） |
| successfulBidPrice | 落札価格 |
| ministryCd | 府省コード（2桁） |
| biddingMethodCd | 入札方式コード（7桁） |
| tradeNameKanji | 商号又は名称 |
| corporationNo | 法人番号（13桁） |

### 法人番号公表サイト（国税庁）

- 企業の名寄せに使用（法人番号をキーとする）
- 取得情報: 企業名、所在地、資本金など

---

## MVP機能（初期リリース）

### 1. サンキーダイアグラム（メイン機能）

**表示内容**
- 省庁（左） → 企業（右）のお金の流れを可視化
- 線の太さ = 金額の大きさ

**フィルタ・制御**
- 年度選択（直近数年分）
- 上位N社表示（デフォルト: 上位50社）
- 金額フィルタ（例: 1億円以上のみ表示）

**インタラクション**
- 省庁クリック → その省庁の発注先のみ表示（ドリルダウン）
- 企業クリック → 企業詳細ページへ遷移

### 2. 企業検索（サブ機能）

**検索方法**
- 企業名で検索
- 将来的に法人番号検索も対応

**検索結果**
- 企業一覧を表示
- クリックで企業詳細ページへ

### 3. 企業詳細ページ

**表示内容**
- 企業基本情報
  - 企業名
  - 法人番号
  - 所在地
  - 資本金
- 受注履歴一覧
  - 発注省庁
  - 案件名
  - 落札金額
  - 契約日

---

## 将来機能（MVP後）

### フェーズ2

- [ ] 省庁別、年度別、金額帯別フィルタ
- [ ] インクリメンタル検索（入力補完）
- [ ] 法人番号での検索
- [ ] サンキーダイアグラム3層化（省庁 → 案件カテゴリ → 企業）

### フェーズ3

- [ ] 談合検知機能
  - 落札率の異常値検出（予定価格データがある案件）
  - 同一企業群の繰り返し落札パターン検出
- [ ] グラフネットワーク可視化
- [ ] 時系列変化の可視化（年度スライダー）

### フェーズ4

- [ ] ユーザー登録機能
- [ ] 通知機能（特定企業の新規落札など）

---

## システム構成

```
gyosei_nyusatsu/
├── frontend/          # Next.js (React)
├── backend/
│   ├── api/           # Django REST API
│   └── crawler/       # データ収集・解析
└── SPECIFICATION.md
```

### frontend (Next.js)

**役割**
- サンキーダイアグラム描画
- 検索UI
- 企業詳細ページ

**主要ライブラリ**
- Next.js
- D3.js または同等のサンキーダイアグラムライブラリ
- Tailwind CSS（候補）

### backend/api (Django)

**役割**
- REST API提供
- データベースアクセス

**主要エンドポイント（想定）**
```
GET /api/sankey?year=2024&limit=50&min_amount=100000000
GET /api/sankey?year=2024&ministry_id=xxx
GET /api/companies?q=検索ワード
GET /api/companies/{company_id}
GET /api/companies/{company_id}/contracts
GET /api/ministries
```

**主要ライブラリ**
- Django
- Django REST Framework
- psycopg2（PostgreSQL接続）

### backend/crawler

**役割**
- 調達ポータルからCSV自動取得（日次）
- データパース・クレンジング
- DB投入（生SQL）
- 集計テーブル更新
- 法人番号APIから企業情報取得

**アーキテクチャ**
```
crawler/
├── main.py               # エントリポイント（CLI）
├── tasks/
│   ├── seed_masters.py       # マスターデータ（府省・入札方式）投入
│   ├── fetch_data.py         # 調達ポータルからJSON取得
│   ├── import_contracts.py   # JSONパース → DB投入
│   ├── fetch_company_info.py # 法人番号API → 企業情報更新
│   └── update_summaries.py   # 集計テーブル更新
├── clients/
│   ├── procurement_portal.py     # 調達ポータルHTTPクライアント
│   └── corporate_number_api.py   # 法人番号APIクライアント
├── data/
│   └── seeds/
│       ├── ministries.json   # 府省マスタ（52件）
│       └── bid_types.json    # 入札方式マスタ（16件）
├── db.py                 # DB接続・SQL実行
└── config.py             # 設定（環境変数読み込み）
```

**処理フロー（初期セットアップ）**
```
1. seed_masters      : 府省・入札方式のマスターデータ投入（初回のみ）
```

**処理フロー（日次バッチ）**
```
1. fetch_data        : 調達ポータルからJSONダウンロード
2. import_contracts  : JSONパース → contracts, companies へINSERT
3. fetch_company_info: 新規企業の法人番号API呼び出し → companies更新
4. update_summaries  : ministry_company_summaries を再計算
5. crawl_logs        : 実行結果を記録
```

**主要ライブラリ**
- `httpx`: HTTP通信（調達ポータル、法人番号API）
- `psycopg2`: PostgreSQL接続・生SQL実行
- `typer`: CLIインターフェース

**実行方法**
```bash
# 初期セットアップ（マスターデータ投入）
python main.py seed-masters

# 日次バッチ全体
python main.py run-daily

# 個別タスク
python main.py fetch-fiscal 2025       # 年度データ取得（4月〜翌3月）
python main.py fetch-monthly 2025 4    # 月次データ取得
python main.py fetch-yesterday         # 前日差分取得
python main.py import-data data/fiscal_2025.json
python main.py update-summary
```

**スケジューリング**
- 本番: cron または systemd timer で日次実行
- 開発: 手動実行

**マイグレーション**
- Django側（api）の `manage.py migrate` で管理
- crawlerはマイグレーションを持たない（スキーマ定義はapi側に集約）

---

## データモデル

### 1. ministries（府省マスタ）

| カラム | 型 | 制約 | 説明 |
|--------|------|------|------|
| id | UUID | PK | 主キー |
| code | VARCHAR(10) | UNIQUE, NOT NULL | 府省コード |
| name | VARCHAR(100) | NOT NULL | 府省名 |
| parent_id | UUID | FK(ministries.id), NULL | 親府省（下部組織の場合） |
| created_at | TIMESTAMP | NOT NULL | 作成日時 |
| updated_at | TIMESTAMP | NOT NULL | 更新日時 |

**備考**: 52組織。親子関係は手動マッピング。

---

### 2. companies（企業マスタ）

| カラム | 型 | 制約 | 説明 |
|--------|------|------|------|
| id | UUID | PK | 主キー |
| corporate_number | VARCHAR(13) | UNIQUE, NOT NULL | 法人番号 |
| name | VARCHAR(200) | NOT NULL | 企業名 |
| address | VARCHAR(500) | NULL | 所在地 |
| capital | BIGINT | NULL | 資本金（円） |
| parent_company_id | UUID | FK(companies.id), NULL | 親会社 |
| created_at | TIMESTAMP | NOT NULL | 作成日時 |
| updated_at | TIMESTAMP | NOT NULL | 更新日時 |

**備考**: 親会社・子会社関係はEDINETから取得予定。

---

### 3. bid_types（入札方式マスタ）

| カラム | 型 | 制約 | 説明 |
|--------|------|------|------|
| id | UUID | PK | 主キー |
| code | VARCHAR(10) | UNIQUE, NOT NULL | 入札方式コード（S1, A1, L1, P1等） |
| name | VARCHAR(100) | NOT NULL | 入札方式名 |

**備考**: 16種類（一般競争入札・最低価格、随意契約方式・公募型プロポーザル方式など）

---

### 4. contracts（契約データ）

| カラム | 型 | 制約 | 説明 |
|--------|------|------|------|
| id | UUID | PK | 主キー |
| source_id | VARCHAR(30) | UNIQUE, NOT NULL | 調達案件番号（重複取込防止） |
| ministry_id | UUID | FK(ministries.id), NOT NULL | 発注府省 |
| company_id | UUID | FK(companies.id), NOT NULL | 落札企業 |
| bid_type_id | UUID | FK(bid_types.id), NOT NULL | 入札方式 |
| title | VARCHAR(500) | NOT NULL | 調達案件名称 |
| amount | BIGINT | NOT NULL | 落札価格（円） |
| expected_price | BIGINT | NULL | 予定価格（円） |
| contract_date | DATE | NOT NULL | 落札決定日 |
| fiscal_year | SMALLINT | NOT NULL | 年度 |
| created_at | TIMESTAMP | NOT NULL | 作成日時 |

---

### 5. ministry_company_summaries（集計テーブル）

| カラム | 型 | 制約 | 説明 |
|--------|------|------|------|
| id | UUID | PK | 主キー |
| fiscal_year | SMALLINT | NOT NULL | 年度 |
| ministry_id | UUID | FK(ministries.id), NOT NULL | 府省 |
| company_id | UUID | FK(companies.id), NOT NULL | 企業 |
| total_amount | BIGINT | NOT NULL | 合計金額 |
| contract_count | INT | NOT NULL | 契約件数 |
| updated_at | TIMESTAMP | NOT NULL | 更新日時 |

**インデックス**:
- `(fiscal_year, ministry_id)`
- `(fiscal_year, company_id)`
- `(fiscal_year, total_amount DESC)`

**備考**: サンキーダイアグラム用。日次バッチで事前計算。

---

### 6. crawl_logs（クロールログ）

| カラム | 型 | 制約 | 説明 |
|--------|------|------|------|
| id | UUID | PK | 主キー |
| started_at | TIMESTAMP | NOT NULL | 開始日時 |
| finished_at | TIMESTAMP | NULL | 終了日時 |
| status | VARCHAR(20) | NOT NULL | success / failed / running |
| records_fetched | INT | NULL | 取得件数 |
| records_inserted | INT | NULL | 新規登録件数 |
| error_message | TEXT | NULL | エラー内容 |

**備考**: 日次バッチの実行履歴。障害調査・データ欠損確認用。

---

### ER図（簡易）

```
ministries (1) ──────< (N) contracts (N) >────── (1) companies
     │                        │
     │                        │
     └──< (self: parent)      └── (1) bid_types

companies (1) ──< (self: parent_company)

ministry_company_summaries
     └── FK: ministry_id, company_id
```

---

## 非機能要件

### パフォーマンス

- サンキーダイアグラム表示: 3秒以内
- 検索結果表示: 1秒以内

### セキュリティ

- 公開データのみ扱うため認証不要（MVP）
- SQLインジェクション対策（Django ORM使用）
- XSS対策

### 運用

- データ更新: 日次バッチ（crawler）
- 初期データ: 直近数年分を投入

---

## 未決定事項

- [ ] ホスティング先（AWS / GCP / Vercel + 外部DB など）
- [ ] データベース選定（PostgreSQL想定）
- [ ] 具体的なサンキーダイアグラムライブラリ選定
- [ ] CSSフレームワーク選定
