# 機能要件定義書

> 業務フロー・ユースケース（02）を実現するために必要な機能を、API仕様・バッチ処理仕様・統合仕様として定義する。
> **MVPスコープ（Phase 1）と将来スコープ（Phase 2以降）を明確に分離する。**

**バージョン**: 0.4.0
**最終更新**: 2026-02-08
**ステータス**: ドラフト
**関連ドキュメント**:
- [00_system_concept.md](./00_system_concept.md) — システム全体コンセプト
- [01_business_requirements.md](./01_business_requirements.md) — 業務要件定義書
- [02_business_flows_and_usecases.md](./02_business_flows_and_usecases.md) — 業務フロー・ユースケース

---

## 0. 凡例

| 記号 | 意味 |
|------|------|
| **[MVP]** | Phase 1 で実装する機能 |
| **[P2]** | Phase 2 で実装する機能 |
| **[P3]** | Phase 3 で実装する機能 |
| **[P4]** | Phase 4 で実装する機能 |

---

## 1. API 共通仕様

### 1.1 ベースURL

```
/api/v1
```

### 1.2 認証 [MVP]

| 項目 | 仕様 |
|------|------|
| 方式 | Bearer Token（API Key） |
| ヘッダー | `Authorization: Bearer <api_key>` |
| API Key 生成 | `POST /api/v1/auth/api-keys`（admin のみ） |
| API Key 管理 | ユーザーごとに複数発行可。個別の無効化が可能 |

**[P3] 将来拡張**: OAuth 2.0 / OIDC によるトークン認証、会社・帳簿レベルのスコープ制御

### 1.3 レスポンスエンベロープ [MVP]

**成功時**:
```json
{
  "ok": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "per_page": 50,
    "total": 238,
    "request_id": "req_abc123"
  }
}
```

**エラー時**:
```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "人間が読めるエラーメッセージ",
    "details": { ... },
    "request_id": "req_abc123"
  }
}
```

### 1.4 共通エラーコード [MVP]

| HTTP | code | 意味 |
|------|------|------|
| 400 | `VALIDATION_ERROR` | リクエストバリデーション失敗 |
| 400 | `JOURNAL_IMBALANCED` | 貸借不一致（SUM(amount) <> 0） |
| 400 | `PERIOD_CLOSED` | 締め済み期間への操作（登録・更新・確定・削除・取消すべて不可） |
| 401 | `UNAUTHORIZED` | 認証失敗 |
| 403 | `FORBIDDEN` | 権限不足 |
| 404 | `NOT_FOUND` | リソースが存在しない |
| 409 | `CONFLICT` | 競合（重複科目コード等） |
| 409 | `ALREADY_CONFIRMED` | 確定済み仕訳の直接編集 |
| 409 | `ALREADY_REVERSED` | 取消済み仕訳の再操作 |
| 422 | `INACTIVE_ACCOUNT` | 無効化済み勘定科目の使用 |
| 429 | `RATE_LIMITED` | レート制限超過 |
| 500 | `INTERNAL_ERROR` | 内部エラー |

### 1.5 ページネーション [MVP]

クエリパラメータ方式:

| パラメータ | 型 | デフォルト | 最大値 | 説明 |
|-----------|------|----------|--------|------|
| `page` | integer | 1 | - | ページ番号 |
| `per_page` | integer | 50 | 200 | 1ページあたりの件数 |
| `sort` | string | `created_at` | - | ソートフィールド |
| `order` | string | `desc` | - | `asc` / `desc` |

### 1.6 日付・金額の表現 [MVP]

| 項目 | 形式 | 例 |
|------|------|---|
| 日付 | ISO 8601 (`YYYY-MM-DD`) | `2026-01-15` |
| 日時 | ISO 8601 (`YYYY-MM-DDTHH:mm:ssZ`) | `2026-01-15T09:30:00Z` |
| 金額 | 文字列型の固定小数点 | `"12345.00"` |
| 会計期間 | `YYYY-MM` | `2026-01` |

> 金額は浮動小数点の丸め誤差を避けるため、API上は**文字列**で送受信する。内部は NUMERIC(18,2)。

---

## 2. 勘定科目 API [MVP]

> **対応フロー**: BF-02（勘定科目管理）
> **対応要件**: BR-CORE-01

### FR-ACCT-01: 勘定科目一覧取得

```
GET /api/v1/accounts
```

**クエリパラメータ**:

| パラメータ | 型 | 必須 | 説明 |
|-----------|------|:---:|------|
| `is_active` | boolean | - | `true`: 有効のみ、`false`: 無効のみ |
| `account_type` | string | - | `asset`, `liability`, `equity`, `revenue`, `expense` |
| `parent_id` | uuid | - | 指定した親科目の子科目のみ |
| `search` | string | - | 科目コード or 科目名の部分一致 |
| `flat` | boolean | - | `true`: フラット一覧、`false`(default): 階層ツリー |

**レスポンス例（階層モード）**:
```json
{
  "ok": true,
  "data": [
    {
      "account_id": "uuid-1",
      "account_code": "1000",
      "account_name": "流動資産",
      "account_type": "asset",
      "parent_account_id": null,
      "is_active": true,
      "metadata": {},
      "children": [
        {
          "account_id": "uuid-2",
          "account_code": "1100",
          "account_name": "現金及び預金",
          "account_type": "asset",
          "parent_account_id": "uuid-1",
          "is_active": true,
          "metadata": {},
          "children": []
        }
      ]
    }
  ]
}
```

### FR-ACCT-02: 勘定科目作成

```
POST /api/v1/accounts
```

**リクエストボディ**:
```json
{
  "account_code": "7100",
  "account_name": "消耗品費",
  "account_type": "expense",
  "parent_account_id": "uuid-of-parent",
  "metadata": {
    "description": "事務用品、消耗品の購入費用",
    "usage_examples": ["文房具", "コピー用紙", "トナー"]
  }
}
```

**バリデーションルール**:

| フィールド | ルール |
|-----------|--------|
| `account_code` | 必須。1〜20文字。英数字。ユニーク |
| `account_name` | 必須。1〜200文字 |
| `account_type` | 必須。`asset`, `liability`, `equity`, `revenue`, `expense` のいずれか |
| `parent_account_id` | 任意。指定時は存在する有効な科目であること |
| `metadata` | 任意。JSON オブジェクト |

**レスポンス**: `201 Created` + 作成した科目オブジェクト

### FR-ACCT-03: 勘定科目更新

```
PATCH /api/v1/accounts/:id
```

**制約**:
- `account_type` の変更: 仕訳で使用済みの科目は変更不可（`CONFLICT` エラー）
- `account_code` の変更: 仕訳で使用済みでも可能（内部は UUID で参照するため）

### FR-ACCT-04: 勘定科目無効化

```
POST /api/v1/accounts/:id/deactivate
```

`is_active` を `false` にする。仕訳で使用済みの科目は**削除不可だが無効化は可能**。無効化された科目は新規仕訳で使用できない。

### FR-ACCT-05: 勘定科目有効化

```
POST /api/v1/accounts/:id/activate
```

無効化された科目を再有効化する。

---

## 3. 仕訳 API [MVP]

> **対応フロー**: BF-03, BF-04, BF-05
> **対応要件**: BR-DAILY-01, BR-DAILY-02, BR-DAILY-03, BR-CORE-05

### FR-JRN-01: 仕訳登録

```
POST /api/v1/journals
```

**リクエストボディ**:
```json
{
  "journal_date": "2026-01-15",
  "description": "事務用品購入（Amazon）",
  "source_type": "manual",
  "source_id": null,
  "fiscal_period": "2026-01",
  "lines": [
    {
      "account_code": "7100",
      "amount": "5000",
      "currency": "JPY",
      "tax_code": "tax_10",
      "description": "消耗品費",
      "tags": ["office"],
      "ai_suggested": false,
      "ai_confidence": null
    },
    {
      "account_code": "1120",
      "amount": "500",
      "currency": "JPY",
      "tax_code": null,
      "description": "仮払消費税",
      "ai_suggested": false
    },
    {
      "account_code": "1100",
      "amount": "-5500",
      "currency": "JPY",
      "description": "普通預金",
      "ai_suggested": false
    }
  ],
  "metadata": {
    "vendor": "Amazon.co.jp",
    "order_id": "503-1234567-8901234"
  }
}
```

**バリデーションルール**:

| ルールID | ルール | エラーコード |
|---------|--------|-------------|
| V-JRN-01 | `journal_date` は必須。有効な日付 | `VALIDATION_ERROR` |
| V-JRN-02 | `lines` は最低2行必須 | `VALIDATION_ERROR` |
| V-JRN-03 | 各行の `account_code` が存在し、有効（`is_active=true`）であること | `INACTIVE_ACCOUNT` |
| V-JRN-04 | 各行の `amount <> 0`（ゼロ不可） | `VALIDATION_ERROR` |
| V-JRN-05 | `SUM(amount) = 0`（合計ゼロ） | `JOURNAL_IMBALANCED` |
| V-JRN-06 | `fiscal_period` が指定されていれば、その期間がオープンであること（MVP: 簡易チェック） | `PERIOD_CLOSED` |
| V-JRN-07 | `tax_code` が指定されていれば、存在すること | `VALIDATION_ERROR` |
| V-JRN-08 | `currency` は有効な通貨コード | `VALIDATION_ERROR` |
| V-JRN-09 | 金額は NUMERIC(18,2) の範囲内 | `VALIDATION_ERROR` |

**処理フロー**:
1. リクエストバリデーション（V-JRN-01〜09）
2. `account_code` → `account_id` の解決
3. `tax_code` → `tax_class_id` の解決
4. `journal` レコード挿入（`status='draft'`）
5. `journal_lines` レコード一括挿入
6. `audit_logs` にcreate操作を記録
7. レスポンス返却（作成した仕訳全体）

**レスポンス**: `201 Created`

### FR-JRN-02: 仕訳一覧取得

```
GET /api/v1/journals
```

**クエリパラメータ**:

| パラメータ | 型 | 説明 |
|-----------|------|------|
| `status` | string | `draft`, `confirmed`, `reversed`, `deleted` でフィルタ |
| `fiscal_period` | string | `2026-01` 形式 |
| `date_from` | date | 日付範囲（以上） |
| `date_to` | date | 日付範囲（以下） |
| `source_type` | string | `manual`, `ai_auto`, `plugin:*` |
| `account_code` | string | 仕訳行にこの科目を含む仕訳 |
| `search` | string | 摘要の部分一致 |
| `ai_suggested` | boolean | AI提案の仕訳のみ |
| `min_confidence` | number | AI信頼度の下限 |
| `max_confidence` | number | AI信頼度の上限 |

### FR-JRN-03: 仕訳詳細取得

```
GET /api/v1/journals/:id
```

**レスポンス**:
```json
{
  "ok": true,
  "data": {
    "journal_id": "uuid",
    "journal_date": "2026-01-15",
    "description": "事務用品購入",
    "source_type": "ai_auto",
    "source_id": "doc-uuid",
    "status": "draft",
    "fiscal_period": "2026-01",
    "created_by": "claude-sonnet-4-5-20250929",
    "metadata": {},
    "lines": [
      {
        "line_id": "uuid",
        "account_id": "uuid",
        "account_code": "7100",
        "account_name": "消耗品費",
        "account_type": "expense",
        "amount": "5000",
        "currency": "JPY",
        "tax_class_id": "uuid",
        "tax_code": "tax_10",
        "description": "消耗品費",
        "tags": ["office"],
        "ai_suggested": true,
        "ai_confidence": 0.92
      }
    ],
    "document": {
      "document_id": "doc-uuid",
      "file_url": "https://...",
      "file_type": "image"
    },
    "created_at": "2026-01-15T09:30:00Z",
    "updated_at": "2026-01-15T09:30:00Z"
  }
}
```

### FR-JRN-04: 仕訳更新

```
PUT /api/v1/journals/:id
```

**制約**:
- `status='draft'` の仕訳のみ更新可能
- `confirmed` / `reversed` の仕訳は `ALREADY_CONFIRMED` / `ALREADY_REVERSED` エラー
- 更新時もバリデーション（V-JRN-01〜09）を実行
- `journal_lines` は全置換（PUT semantics）

### FR-JRN-05: 仕訳確定

```
POST /api/v1/journals/:id/confirm
```

**事前条件**: `status='draft'`
**処理**:
1. ステータスを `confirmed` に変更
2. `audit_logs` に `action='confirm'` を記録
3. **[P2]** Webhook/イベント発行（`journal.confirmed`）

**レスポンス**: `200 OK` + 確定後の仕訳オブジェクト

### FR-JRN-06: 仕訳一括確定

```
POST /api/v1/journals/bulk-confirm
```

**リクエストボディ**:
```json
{
  "journal_ids": ["uuid-1", "uuid-2", "uuid-3"]
}
```

**処理**: 各仕訳を個別に確定。全件成功ならコミット、一部失敗なら失敗した仕訳のみエラーとして返し、成功分はコミット。

**レスポンス**:
```json
{
  "ok": true,
  "data": {
    "confirmed": ["uuid-1", "uuid-2"],
    "failed": [
      { "journal_id": "uuid-3", "error": { "code": "ALREADY_CONFIRMED" } }
    ]
  }
}
```

### FR-JRN-07: 逆仕訳（取消）

```
POST /api/v1/journals/:id/reverse
```

**事前条件**: `status='confirmed'`
**処理**:
1. 元仕訳のステータスを `reversed` に変更
2. 各行のamountの符号を反転した逆仕訳を `confirmed` で生成
3. 逆仕訳の `description` に「取消: {元仕訳ID}」を付記
4. 逆仕訳の `metadata.reversed_journal_id` に元仕訳IDを記録
5. `audit_logs` に `action='reverse'` を記録

**レスポンス**: `200 OK` + 逆仕訳オブジェクト

### FR-JRN-08: 仕訳削除（論理削除）

```
DELETE /api/v1/journals/:id
```

**制約**: `status='draft'` のみ削除可能。`confirmed`/`reversed` は逆仕訳で対応。
**処理**: ステータスを `deleted` に変更する（論理削除）。物理削除は行わない。
**監査**: `audit_logs` に `action='delete'` を記録。

> 02_business_flows_and_usecases.md の仕訳状態遷移図に従い、`deleted` は `draft` からのみ遷移可能。

---

## 4. 税区分 API [MVP]

> **対応要件**: BR-TAX-02

### FR-TAX-01: 税区分一覧取得

```
GET /api/v1/tax-classes
```

**レスポンス例**:
```json
{
  "ok": true,
  "data": [
    {
      "tax_class_id": "uuid",
      "tax_code": "tax_10",
      "tax_name": "課税10%",
      "rate": "0.1000",
      "is_active": true
    },
    {
      "tax_class_id": "uuid",
      "tax_code": "tax_8r",
      "tax_name": "軽減税率8%",
      "rate": "0.0800",
      "is_active": true
    },
    {
      "tax_class_id": "uuid",
      "tax_code": "non_taxable",
      "tax_name": "非課税",
      "rate": "0.0000",
      "is_active": true
    }
  ]
}
```

### FR-TAX-02: 税区分作成・更新

```
POST /api/v1/tax-classes
PUT  /api/v1/tax-classes/:id
```

**リクエストボディ**:
```json
{
  "tax_code": "tax_10_sales",
  "tax_name": "課税売上10%",
  "rate": "0.1000",
  "tax_type": "sales",
  "calc_method": "exclusive",
  "rounding": "round_down"
}
```

**バリデーション**:
- `tax_code`: 必須。ユニーク。1〜20文字
- `tax_name`: 必須。1〜100文字
- `rate`: 必須。0以上1未満の NUMERIC(5,4)
- `tax_type`: 任意。`sales`（売上側）/ `purchase`（仕入側）/ `both`（共用）。デフォルト `both`
- `calc_method`: 任意。`exclusive`（外税）/ `inclusive`（内税）。デフォルト `exclusive`
- `rounding`: 任意。`round_down`（切捨て）/ `round_up`（切上げ）/ `round_half_up`（四捨五入）。デフォルト `round_down`

> **税額の計算方針 [MVP]**: 税額は仕訳行として明示的に計上する（仮払消費税/仮受消費税の勘定科目を使用）。`tax_code` は「この行がどの税区分に該当するか」のメタデータとして記録し、将来の税区分別集計（FR-RPT-08）に使用する。税額の自動計算機能はPhase 2で実装。

---

## 5. 通貨・為替 API [MVP]

> **対応要件**: BR-NF-04

### FR-CUR-01: 通貨一覧

```
GET /api/v1/currencies
```

### FR-CUR-02: 為替レート照会

```
GET /api/v1/currency-rates
```

**クエリパラメータ**:

| パラメータ | 型 | 説明 |
|-----------|------|------|
| `base` | string | ベース通貨（例: `JPY`） |
| `target` | string | ターゲット通貨（例: `USD`） |
| `date` | date | レート日付。省略時は最新 |
| `date_from` | date | 期間指定（以上） |
| `date_to` | date | 期間指定（以下） |

### FR-CUR-03: 為替レート登録

```
POST /api/v1/currency-rates
```

手動登録またはバッチによる外部ソース取込み。

---

## 6. 証憑 API [MVP]

> **対応フロー**: BF-03
> **対応要件**: BR-DAILY-03

### FR-DOC-01: 証憑アップロード

```
POST /api/v1/documents
Content-Type: multipart/form-data
```

**フィールド**:

| フィールド | 型 | 必須 | 説明 |
|-----------|------|:---:|------|
| `file` | binary | ○ | アップロードファイル |
| `file_type` | string | - | `pdf`, `image`, `csv`, `email`。省略時は拡張子から推定 |
| `source` | string | - | `upload`, `email`, `api` |
| `metadata` | JSON | - | 補足情報 |

**制約**:
- ファイルサイズ上限: 20MB
- 対応形式: JPG, PNG, PDF, CSV, EML
- MinIO（S3互換）にファイルを格納し、`file_url` を記録

**処理フロー**:
1. ファイルをオブジェクトストレージに保存
2. `documents` レコードを `status='pending'` で作成
3. レスポンスで `document_id` を返却
4. **非同期**: AI入力パイプラインがOCR+仕訳案生成を実行（FR-AI-01参照）

### FR-DOC-02: 証憑詳細取得

```
GET /api/v1/documents/:id
```

**レスポンス**: 証憑メタデータ + `raw_text`（OCR結果）+ 紐付く仕訳のリスト

### FR-DOC-03: 証憑一覧

```
GET /api/v1/documents
```

**フィルタ**: `status`, `file_type`, `source`, `date_from`, `date_to`

---

## 7. レポート API [MVP]

> **対応フロー**: BF-11, BF-12
> **対応要件**: BR-CORE-04

### 7.0 試算表API [MVP] ← 競合分析追加

> **競合分析**: 全競合（freee/MF/弥生/GnuCash/Beancount/ERPNext）が対応。日本の経理実務の最重要レポート。

#### FR-RPT-01: 試算表取得

| 項目 | 内容 |
|------|------|
| メソッド | `GET` |
| パス | `/api/v1/reports/trial-balance` |
| 認証 | 必須 |
| Phase | 1 (MVP) |

**クエリパラメータ**:

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `date_to` | string (YYYY-MM-DD) | ※1 | 集計基準日 |
| `fiscal_period` | string (YYYY-MM) | ※1 | 会計期間コード |
| `account_type` | string | 任意 | フィルタ: asset, liability, equity, revenue, expense |
| `include_zero` | boolean | 任意 | 残高ゼロの科目を含めるか（デフォルト: false） |

※1: `date_to` と `fiscal_period` はいずれか一方が必須（排他）

**レスポンス例**:

```json
{
  "ok": true,
  "data": {
    "report_type": "trial_balance",
    "date_to": "2025-12-31",
    "generated_at": "2025-12-31T23:59:59Z",
    "accounts": [
      {
        "account_code": "1000",
        "account_name": "現金",
        "account_type": "asset",
        "opening_balance": 0,
        "debit_total": 500000,
        "credit_total": 0,
        "closing_balance": 500000
      },
      {
        "account_code": "1100",
        "account_name": "普通預金",
        "account_type": "asset",
        "opening_balance": 0,
        "debit_total": 1500000,
        "credit_total": 200000,
        "closing_balance": 1300000
      }
    ],
    "totals": {
      "debit_total": 3000000,
      "credit_total": 3000000,
      "is_balanced": true
    }
  }
}
```

**バリデーション**: V-RPT-01: `date_to` と `fiscal_period` はいずれか一方のみ指定可能

### FR-RPT-02: 損益計算書（PL）

```
GET /api/v1/reports/profit-loss
```

**クエリパラメータ**: `fiscal_period`, `date_from`, `date_to`

**レスポンス構造**:
```json
{
  "ok": true,
  "data": {
    "period": { "from": "2026-01-01", "to": "2026-01-31" },
    "sections": [
      {
        "section": "revenue",
        "label": "売上高",
        "accounts": [...],
        "subtotal": "2000000.00"
      },
      {
        "section": "cost_of_sales",
        "label": "売上原価",
        "accounts": [...],
        "subtotal": "800000.00"
      },
      {
        "section": "gross_profit",
        "label": "売上総利益",
        "amount": "1200000.00"
      },
      {
        "section": "operating_expenses",
        "label": "販売費及び一般管理費",
        "accounts": [...],
        "subtotal": "600000.00"
      },
      {
        "section": "operating_income",
        "label": "営業利益",
        "amount": "600000.00"
      }
    ]
  }
}
```

### FR-RPT-03: 貸借対照表（BS）

```
GET /api/v1/reports/balance-sheet
```

**クエリパラメータ**: `date` （指定日時点のBS）

**レスポンス構造**: 資産の部 / 負債の部 / 純資産の部 の階層構造

### FR-RPT-04: 総勘定元帳

```
GET /api/v1/reports/general-ledger
```

**クエリパラメータ**:

| パラメータ | 型 | 必須 | 説明 |
|-----------|------|:---:|------|
| `account_code` | string | ○ | 対象科目 |
| `date_from` | date | ○ | 期間開始 |
| `date_to` | date | ○ | 期間終了 |

**レスポンス**: 科目の期首残高 + 仕訳明細一覧 + 期末残高

### FR-RPT-05: 残高照会

```
GET /api/v1/balances
```

**クエリパラメータ**:

| パラメータ | 型 | 説明 |
|-----------|------|------|
| `date` | date | 時点指定 |
| `fiscal_period` | string | 期間指定 |
| `account_type` | string | 科目種別フィルタ |
| `account_code` | string | 特定科目 |

### [P2] FR-RPT-06: 月次推移表

```
GET /api/v1/reports/monthly-trend
```

**クエリパラメータ**: `period_from`, `period_to`, `account_type`

12ヶ月分の科目別残高推移を返す。

### [P2] FR-RPT-07: キャッシュフロー計算書

```
GET /api/v1/reports/cash-flow
```

営業/投資/財務の3区分でキャッシュフローを算出。

### [P2] FR-RPT-08: 税区分別集計

```
GET /api/v1/reports/tax-summary
```

課税売上/課税仕入/非課税売上等の税区分別集計。消費税申告の元資料。

---

## 8. ユーザー・認証 API [MVP]

> **対応要件**: BR-AUTH-01, BR-AUTH-02

### FR-USR-01: ユーザー CRUD

```
POST   /api/v1/users          # 作成（admin のみ）
GET    /api/v1/users           # 一覧（admin のみ）
GET    /api/v1/users/:id       # 詳細
PUT    /api/v1/users/:id       # 更新
DELETE /api/v1/users/:id       # 無効化（admin のみ）
```

**ロール（MVP）**:

| ロール | 権限概要 |
|--------|---------|
| `admin` | 全操作。ユーザー管理、システム設定 |
| `editor` | 仕訳・証憑・レポートの全操作 |
| `viewer` | 読み取りのみ（仕訳閲覧、レポート出力） |
| `ai_agent` | AI用。仕訳ドラフト作成、証憑処理、判断ログ記録 |

### FR-USR-02: API Key 管理

```
POST   /api/v1/auth/api-keys       # 発行
GET    /api/v1/auth/api-keys        # 一覧
DELETE /api/v1/auth/api-keys/:id    # 無効化
```

### FR-USR-03: 監査ログ照会

```
GET /api/v1/audit-logs
```

**クエリパラメータ**: `user_id`, `action`, `target_table`, `target_id`, `date_from`, `date_to`

#### FR-USR-04: RBACパーミッションマトリクス [MVP] ← 競合分析追加

| 項目 | 内容 |
|------|------|
| メソッド | `GET` |
| パス | `/api/v1/rbac/permissions` |
| 認証 | 必須 |

**ロール別パーミッションマトリクス**:

| エンドポイント | Admin | Editor | Viewer | AI Agent |
|--------------|:-----:|:------:|:------:|:--------:|
| `POST /journals` | ✓ | ✓ | × | ✓(draft) |
| `PUT /journals/:id` | ✓ | ✓ | × | × |
| `POST /journals/:id/confirm` | ✓ | ✓ | × | × |
| `POST /journals/:id/reverse` | ✓ | × | × | × |
| `GET /journals` | ✓ | ✓ | ✓ | ✓ |
| `POST /accounts` | ✓ | × | × | × |
| `PUT /accounts/:id` | ✓ | × | × | × |
| `GET /accounts` | ✓ | ✓ | ✓ | ✓ |
| `GET /reports/*` | ✓ | ✓ | ✓ | ✓ |
| `GET /ai/*` | ✓ | ✓ | ✓ | ✓ |
| `POST /ai/suggest-journal` | ✓ | ✓ | × | ✓ |
| `POST /documents` | ✓ | ✓ | × | ✓ |
| `POST /plugins` | ✓ | × | × | × |
| `POST /plugins/:id/activate` | ✓ | × | × | × |
| `GET /plugins` | ✓ | ✓ | ✓ | ✓ |
| `POST /users` | ✓ | × | × | × |
| `PUT /users/:id` | ✓ | × | × | × |

---

## 9. AI 関連 API [MVP]

> **対応フロー**: BF-03, BF-14, BF-15
> **対応要件**: BR-DAILY-02, BR-AI-01, BR-AI-02, BR-AI-03

### FR-AI-01: 仕訳提案（証憑→仕訳案）

```
POST /api/v1/ai/suggest-journal
```

**リクエストボディ**:
```json
{
  "document_id": "doc-uuid"
}
```

**処理フロー**:
1. 証憑の `raw_text` を取得（未抽出なら OCR を実行）
2. 勘定科目辞書（`GET /ai/account-dictionary`）を取得
3. 税区分一覧を取得
4. LLM に送信し、以下を推論:
   - 日付、取引先、金額、税区分、勘定科目、摘要
5. 推論結果を `ai_annotations` に記録
6. 仕訳案（draft）を `POST /journals` で登録
7. 結果を返却

**レスポンス**:
```json
{
  "ok": true,
  "data": {
    "journal": { "...仕訳オブジェクト..." },
    "annotation": {
      "annotation_id": "uuid",
      "model_name": "claude-sonnet-4-5-20250929",
      "task_type": "extract",
      "confidence": 0.87,
      "output_json": {
        "vendor": "Amazon.co.jp",
        "date": "2026-01-15",
        "amount": 5500,
        "tax_rate": 0.10,
        "suggested_accounts": [
          { "code": "7100", "name": "消耗品費", "confidence": 0.87 },
          { "code": "7200", "name": "事務用品費", "confidence": 0.08 }
        ]
      }
    }
  }
}
```

### FR-AI-02: AI用科目辞書

```
GET /api/v1/ai/account-dictionary
```

有効な科目を、AIが判断しやすい形式（名称、説明、使用例、過去の使用頻度付き）で返す。

**レスポンス例**:
```json
{
  "ok": true,
  "data": [
    {
      "account_code": "7100",
      "account_name": "消耗品費",
      "account_type": "expense",
      "description": "事務用品、消耗品の購入費用",
      "usage_examples": ["文房具", "コピー用紙", "トナー"],
      "usage_count_30d": 15
    }
  ]
}
```

### FR-AI-03: AI用フラットビュー

```
GET /api/v1/ai/flat-transactions
```

`v_ai_safe_transactions` ビュー（機密情報除外済み）のデータをJSON形式で返す。LLMコンテキストに渡すことを想定。

> **セキュリティ**: AIクライアントには `v_flat_transactions`（生データ）ではなく `v_ai_safe_transactions`（PII除外済み）を使用する。`metadata` から `bank_account`, `personal_info`, `ssn` 等の機密キーを除外。

**クエリパラメータ**: `date_from`, `date_to`, `limit`

#### FR-AI-03.1: LLMコンテキスト最適化ビュー [MVP] ← 競合分析追加

> **競合分析**: Puzzle/DigitsはAI最適化APIを閉鎖的に内部実装。当社はオープンに公開し差別化。

| 項目 | 内容 |
|------|------|
| メソッド | `GET` |
| パス | `/api/v1/ai/llm-view` |
| 認証 | 必須（read:journals権限） |

**クエリパラメータ**:

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `from` | string (YYYY-MM-DD) | 任意 | 開始日 |
| `to` | string (YYYY-MM-DD) | 任意 | 終了日 |
| `limit` | integer | 任意 | 最大件数（デフォルト: 100） |
| `summary` | boolean | 任意 | true=集計サマリモード |
| `fields` | string | 任意 | 返却フィールド指定（カンマ区切り） |

**レスポンス例（通常モード）**:

```json
{
  "ok": true,
  "data": {
    "format": "llm_optimized_v1",
    "count": 2,
    "transactions": [
      {
        "id": "j_001",
        "date": "2025-02-07",
        "desc": "事務用品購入（Amazon）",
        "intent": "purchase",
        "total": 5500,
        "cur": "JPY",
        "lines": [
          {"acct": "7100", "name": "事務用品費", "amt": 5500, "tax": "10%"},
          {"acct": "1100", "name": "普通預金", "amt": -5500}
        ],
        "src": "plugin:bank-import",
        "ai": {"confidence": 0.92, "model": "claude-sonnet-4-5-20250929"}
      }
    ]
  }
}
```

**LLM最適化ポイント**:
- フィールド名短縮（`description`→`desc`, `amount`→`amt`）でトークン削減
- `intent`フィールドで取引の意図を明示（purchase/sales/payroll/tax/transfer等）
- `summary=true`時は勘定科目別集計のみ返却（大量仕訳のコンテキスト圧縮）

### FR-AI-04: AI判断ログ照会

```
GET /api/v1/ai/annotations
```

**クエリパラメータ**: `target_table`, `target_id`, `model_name`, `task_type`, `date_from`, `date_to`

### 9.5 プラグイン管理API [P1] ← 競合分析追加

> **競合分析**: freee/MF/弥生にはAIプラグインAPIが存在しない。Beancountも未実装。当社の差別化の核。

#### FR-PLG-01: プラグイン登録

| 項目 | 内容 |
|------|------|
| メソッド | `POST` |
| パス | `/api/v1/plugins` |
| 認証 | Admin権限必須 |

**リクエスト例**:

```json
{
  "name": "auto-categorize",
  "version": "1.0.0",
  "description": "摘要テキストから勘定科目を自動推定するプラグイン",
  "author": "core-team",
  "entry_point": "https://localhost:3001/plugins/auto-categorize",
  "permissions": ["read:journals", "read:accounts", "write:ai_annotations"],
  "hooks": ["onJournalCreated"],
  "config_schema": {
    "type": "object",
    "properties": {
      "confidence_threshold": { "type": "number", "default": 0.8 },
      "ai_provider": { "type": "string", "default": "anthropic" }
    }
  }
}
```

**レスポンス例**:

```json
{
  "ok": true,
  "data": {
    "plugin_id": "plg_abc123",
    "name": "auto-categorize",
    "version": "1.0.0",
    "status": "registered",
    "created_at": "2025-02-08T10:00:00Z"
  }
}
```

#### FR-PLG-02: プラグイン一覧取得

| 項目 | 内容 |
|------|------|
| メソッド | `GET` |
| パス | `/api/v1/plugins` |
| 認証 | 必須 |

#### FR-PLG-03: プラグイン有効化

| 項目 | 内容 |
|------|------|
| メソッド | `POST` |
| パス | `/api/v1/plugins/:plugin_id/activate` |
| 認証 | Admin権限必須 |

#### FR-PLG-04: プラグイン無効化

| 項目 | 内容 |
|------|------|
| メソッド | `POST` |
| パス | `/api/v1/plugins/:plugin_id/deactivate` |
| 認証 | Admin権限必須 |

#### FR-PLG-05: プラグインアンインストール

| 項目 | 内容 |
|------|------|
| メソッド | `DELETE` |
| パス | `/api/v1/plugins/:plugin_id` |
| 認証 | Admin権限必須 |

### [P2] FR-AI-05: 自然言語クエリ

```
POST /api/v1/ai/query
```

自然言語で質問し、AIが集計・分析して回答を返す。

### [P2] FR-AI-06: 異常検知スキャン

```
POST /api/v1/ai/anomaly-scan
```

指定期間の仕訳データに対して異常検知を実行し、アラートリストを返す。

---

## 10. タグ API [MVP]

> **対応要件**: BR-MGMT-01

### FR-TAG-01: タグ CRUD

```
POST   /api/v1/tags
GET    /api/v1/tags
PUT    /api/v1/tags/:id
DELETE /api/v1/tags/:id
```

### FR-TAG-02: エンティティへのタグ付与・解除

```
POST   /api/v1/entity-tags
DELETE /api/v1/entity-tags/:id
GET    /api/v1/entity-tags?entity_table=journals&entity_id=uuid
```

---

## 11. Webhook・イベント [P2]

> **対応要件**: BR-MOD-01, BR-MOD-02
> **対応フロー**: BF-06〜BF-10（モジュール連携）

### [P2] FR-EVT-01: Webhook 登録

```
POST /api/v1/webhooks
```

**リクエスト**:
```json
{
  "url": "https://module.example.com/webhook",
  "events": ["journal.confirmed", "journal.reversed", "period.closed"],
  "secret": "webhook_secret_key"
}
```

### [P2] FR-EVT-02: イベント種別

| イベント | トリガー |
|---------|---------|
| `journal.created` | 仕訳作成時 |
| `journal.confirmed` | 仕訳確定時 |
| `journal.reversed` | 仕訳取消時 |
| `document.uploaded` | 証憑アップロード時 |
| `document.processed` | 証憑処理完了時 |
| `period.closed` | 会計期間クローズ時 |
| `period.locked` | 会計期間ロック時 |

---

## 12. 会計期間 API

### [MVP] FR-PRD-01: 会計期間の簡易管理

MVPでは `journals.fiscal_period`（文字列）で管理する。明示的な期間マスタは持たないが、API レベルで以下を提供:

```
GET /api/v1/fiscal-periods
```

仕訳データから自動集計した期間一覧を返す。

**MVP での締め制御**:
- 環境変数またはConfig で `CLOSED_PERIODS=2026-01,2026-02` のようにカンマ区切りで設定
- 仕訳登録/更新/確定時にチェック

### [P3] FR-PRD-02: 会計期間マスタ

`fiscal_periods` テーブルによる正式な期間管理。オープン/クローズ/ロック状態の遷移API。

---

## 13. 将来 API（Phase 2〜4 スコープ）

以下は MVP では実装しないが、API 設計上の一貫性のために定義する。

### [P1.5] 銀行連携API（優先度A）← 競合分析追加

> **競合分析**: freee/MF/弥生が全て対応。Phase 2まで待つと「古いツール」のレッテルリスク。

| メソッド | パス | 説明 |
|----------|------|------|
| `POST`   | `/bank-accounts` | 銀行口座登録 |
| `GET`    | `/bank-accounts` | 銀行口座一覧 |
| `GET`    | `/bank-accounts/:id` | 銀行口座詳細 |
| `POST`   | `/bank-accounts/:id/sync` | 明細同期実行（手動トリガー） |
| `GET`    | `/bank-accounts/:id/sync-status` | 同期ステータス確認 |
| `GET`    | `/bank-accounts/:id/transactions` | 取込済み明細一覧 |
| `POST`   | `/bank-accounts/:id/transactions/:txn_id/match` | 明細→仕訳マッチング |

### [P2] 銀行・カード連携

| エンドポイント | 説明 |
|--------------|------|
| `POST /api/v1/bank-accounts` | 銀行口座登録 |
| `GET /api/v1/bank-accounts/:id/statements` | 明細一覧 |
| `POST /api/v1/bank-accounts/:id/sync` | 明細同期実行 |
| `GET /api/v1/bank-accounts/:id/reconciliation` | 残高照合 |

### [P2] 請求・売掛

| エンドポイント | 説明 |
|--------------|------|
| `POST /api/v1/invoices` | 請求書作成 |
| `POST /api/v1/invoices/:id/match` | 入金消込 |
| `GET /api/v1/receivables` | 売掛金一覧 |
| `GET /api/v1/receivables/aging` | エージング分析 |

### [P2] 支払・買掛

| エンドポイント | 説明 |
|--------------|------|
| `POST /api/v1/payables` | 買掛金登録 |
| `GET /api/v1/payment-schedule` | 支払予定一覧 |
| `POST /api/v1/payables/:id/match` | 支払消込 |

### [P3] 連結

| エンドポイント | 説明 |
|--------------|------|
| `POST /api/v1/companies` | 会社登録 |
| `POST /api/v1/consolidation/execute` | 連結処理実行 |
| `GET /api/v1/consolidation/intercompany` | IC取引照合 |

### [P3] 管理会計

| エンドポイント | 説明 |
|--------------|------|
| `POST /api/v1/dimensions` | 次元マスタ登録 |
| `GET /api/v1/reports/segment` | セグメント別損益 |
| `GET /api/v1/reports/budget-vs-actual` | 予実比較 |

---

## 14. バッチ処理仕様

### 14.1 MVP バッチ

| バッチID | バッチ名 | 実行タイミング | 処理内容 | 対応BR |
|---------|---------|--------------|---------|--------|
| BAT-01 | 為替レート取得 | 日次 (深夜) | 外部API (ECB/BOJ) から主要通貨レートを取得し、`currency_rates` に格納 | BR-NF-04 |
| BAT-02 | ドラフト滞留通知 | 日次 (朝) | 作成から3日以上経過した draft 仕訳のリストを生成し、ログ出力（通知先は将来追加） | BR-DAILY-02 |
| BAT-03 | 監査ログアーカイブ | 月次 (月初) | 3ヶ月以上前の監査ログをアーカイブテーブルに移動 | BR-CORE-05 |

### 14.2 将来バッチ（Phase 2以降）

| バッチID | バッチ名 | Phase | 処理内容 |
|---------|---------|-------|---------|
| BAT-04 | 銀行明細自動取込 | P2 | 登録済み銀行口座の明細を自動取得→AI仕訳案生成 |
| BAT-05 | 異常検知スキャン | P2 | 日次/週次で全仕訳を運用AIがスキャン→アラート生成 |
| BAT-06 | 残高サマリ更新 | P3 | `balances` テーブルの集計値を再計算 |
| BAT-07 | 期末繰越処理 | P3 | BS残高の翌期繰越、PL残高のリセット |

---

## 15. バリデーションルール集約

### 15.1 仕訳バリデーション [MVP]

| ID | ルール | 適用タイミング |
|----|--------|--------------|
| V-JRN-01 | `journal_date` は必須かつ有効な日付 | 作成・更新 |
| V-JRN-02 | `lines` は最低2行 | 作成・更新 |
| V-JRN-03 | 各行の `account_code` が存在し有効 | 作成・更新 |
| V-JRN-04 | 各行の amount <> 0（ゼロ不可） | 作成・更新 |
| V-JRN-05 | SUM(amount) = 0（合計ゼロ） | 作成・更新 |
| V-JRN-06 | 対象 fiscal_period がオープン | 作成・更新・確定 |
| V-JRN-07 | tax_code が存在（指定時） | 作成・更新 |
| V-JRN-08 | currency が有効な通貨コード | 作成・更新 |
| V-JRN-09 | 金額が NUMERIC(18,2) 範囲内 | 作成・更新 |
| V-JRN-10 | draft のみ更新・削除可能 | 更新・削除 |
| V-JRN-11 | confirmed のみ逆仕訳可能 | 逆仕訳 |
| V-JRN-12 | 締め済み期間の仕訳は更新・削除・確定・取消すべて不可 | 全操作 |
| V-JRN-13 | deleted/reversed の仕訳はすべての変更操作が不可 | 全操作 |

### 15.2 科目バリデーション [MVP]

| ID | ルール | 適用タイミング |
|----|--------|--------------|
| V-ACCT-01 | `account_code` はユニーク | 作成 |
| V-ACCT-02 | `account_type` は5種のいずれか | 作成・更新 |
| V-ACCT-03 | 仕訳使用済み科目は `account_type` 変更不可 | 更新 |
| V-ACCT-04 | 仕訳使用済み科目は削除不可（無効化のみ） | 削除 |

### 15.3 レポートバリデーション ← 競合分析追加

| ルールID | 対象 | ルール |
|----------|------|--------|
| V-RPT-01 | 試算表クエリ | `date_to` と `fiscal_period` はいずれか一方のみ指定可能（排他） |
| V-RPT-02 | 試算表クエリ | `date_to` は過去日または当日のみ（未来日不可） |
| V-RPT-03 | 試算表レスポンス | `totals.debit_total` = `totals.credit_total` でなければ内部エラー（データ不整合） |

---

## 16. ヘルスチェック・メンテナンス API [MVP]

### FR-SYS-01: ヘルスチェック

```
GET /api/v1/health
```

認証不要。DB接続・ストレージ接続の確認。

**レスポンス**:
```json
{
  "status": "healthy",
  "version": "0.1.0",
  "checks": {
    "database": "ok",
    "storage": "ok"
  }
}
```

### FR-SYS-02: システム情報

```
GET /api/v1/system/info
```

APIバージョン、利用可能な機能フラグ、設定値（機密情報を除く）を返す。admin のみ。

---

## 17. 機能一覧とフェーズ対応表

| 機能ID | 機能名 | Phase |
|--------|--------|:-----:|
| FR-ACCT-01〜04 | 勘定科目 CRUD | **1** |
| FR-JRN-01〜08 | 仕訳 CRUD + 確定 + 逆仕訳 | **1** |
| FR-TAX-01〜02 | 税区分 CRUD | **1** |
| FR-CUR-01〜03 | 通貨・為替 | **1** |
| FR-DOC-01〜03 | 証憑管理 | **1** |
| FR-RPT-01〜05 | 試算表/PL/BS/元帳/残高 | **1** |
| FR-USR-01〜03 | ユーザー・API Key・監査ログ | **1** |
| FR-AI-01〜04 | AI仕訳提案/辞書/フラットビュー/判断ログ | **1** |
| FR-TAG-01〜02 | タグ管理 | **1** |
| FR-PRD-01 | 会計期間（簡易） | **1** |
| FR-SYS-01〜02 | ヘルスチェック/システム情報 | **1** |
| BAT-01〜03 | 為替取得/ドラフト通知/ログアーカイブ | **1** |
| FR-RPT-06〜08 | 月次推移/CF/税集計 | **2** |
| FR-AI-05〜06 | 自然言語クエリ/異常検知 | **2** |
| FR-EVT-01〜02 | Webhook/イベント | **2** |
| BAT-04〜05 | 銀行自動取込/異常検知 | **2** |
| FR-PRD-02 | 会計期間マスタ（正式） | **3** |
| BAT-06〜07 | 残高サマリ/繰越処理 | **3** |
| 連結/管理会計 API | 会社/次元/連結 | **3** |
| GraphQL API | 柔軟クエリ | **4** |

---

## 変更履歴

| バージョン | 日付 | 変更内容 |
|-----------|------|----------|
| 0.1.0 | 2026-02-07 | 初版作成。MVP API仕様（勘定科目/仕訳/税区分/通貨/証憑/レポート/ユーザー/AI/タグ/期間）、バッチ処理仕様、バリデーションルール、フェーズ対応表 |
| 0.2.0 | 2026-02-07 | Codex CLIレビュー反映: (1) 仕訳statusにdeleted追加（論理削除化）、(2) AI用APIをv_ai_safe_transactionsに変更、(3) 科目APIのPATCH/POST分離、(4) 税区分にtax_type/calc_method/rounding追加、(5) tax_class_code→tax_codeに統一、(6) 期間締めバリデーション強化(V-JRN-12,13)、(7) 税額計算方針の明記 |
| 0.3.0 | 2026-02-08 | 競合分析に基づく追加: 試算表API(FR-RPT-01)、プラグイン管理API(FR-PLG-01~05)、LLM最適化API(FR-AI-03.1)、RBAC(FR-USR-04)、銀行連携API[P1.5]、レポートバリデーション(V-RPT-01~03) |
| 0.4.0 | 2026-02-08 | 符号付き金額モデルへの移行: debit/creditをamount(正=借方,負=貸方)に変更、APIリクエスト/レスポンス例更新、V-JRN-04をamount<>0に変更、V-JRN-05をSUM(amount)=0に変更、LLM最適化ビューのdr/crをamtに統一 |
