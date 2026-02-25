# 書面管理モジュール（Document Pipeline）要件定義

> **バージョン**: 0.2.0 (Draft)
> **作成日**: 2026-02-25
> **ステータス**: レビュー待ち
> **モジュール名**: `@accounting/module-document-pipeline`
> **source_type**: `plugin:document-pipeline`

---

## 1. 概要

### 1.1 目的

商談からライセンスキー発行・請求までの販売プロセスを一元管理する書面管理モジュール。SaaS / ソフトウェアライセンス販売を主な対象とし、以下の6エンティティの**リレーション管理とライセンスキー台帳**を提供する。

**設計思想**: 書面の中身（明細・金額・仕訳）は外部サービス（freee / Google Drive / Box）で管理し、本モジュールは**外部書面へのリンクとエンティティ間のリレーション管理**に特化する。ライセンスキーのみ本モジュールで実データを管理する。

| # | エンティティ | 英語名 | 書面管理方法 | 説明 |
|---|------------|--------|------------|------|
| 1 | 商談 | Deal | 本モジュール内 | 顧客との商談・案件管理 |
| 2 | 見積書 | Quote | **freee リンク** | 商談に紐づく見積書（複数作成可） |
| 3 | 発注書 | Order | **Google Drive / Box リンク** | 顧客からの正式発注（最終見積書に基づく） |
| 4 | ライセンスキー | License Key | **本モジュール内（台帳管理）** | 発注に基づき発行されるソフトウェアライセンス |
| 5 | 利用規約契約 | Service Agreement | **Google Drive / Box リンク** | 利用規約・契約書（複数発注で共有可能） |
| 6 | 請求書 | Invoice | **freee リンク** | 発注に基づく請求書 |

### 1.2 スコープ

- **In Scope**: 上記6エンティティのCRUD、ステータス遷移、リレーション管理、ライセンスキー台帳管理
- **Out of Scope**: 明細行の管理、金額計算、仕訳連携（freee側で管理）、電子署名、決済処理、ライセンス認証サーバー、CRM高度機能（パイプライン分析等）

---

## 2. エンティティ関連図

```
                        ┌─────────────────┐
                        │   Service        │
                        │   Agreement      │
                        │  (利用規約契約)    │
                        └────────┬─────────┘
                                 │ 1
                                 │
┌──────────┐  1:N   ┌──────────┐│ N:1  1:N  ┌──────────────┐
│   Deal   │───────>│  Quote   ││     ┌────>│ License Key  │
│  (商談)   │        │ (見積書)  ││     │     │(ライセンスキー)│
└──────────┘        └────┬─────┘│     │     └──────────────┘
                     1:1 │final  │     │
                         ▼      │     │
                    ┌──────────┐│     │     ┌──────────┐
                    │  Order   │◄─────┘     │ Invoice  │
                    │ (発注書)  │────────────>│ (請求書)  │
                    └──────────┘    1:1     └──────────┘
```

### 2.1 リレーション定義

| 関係 | カーディナリティ | 説明 |
|------|-----------------|------|
| Deal → Quote | 1:N | 1つの商談に対して複数の見積書を作成可能 |
| Quote → Order | 1:1 (条件付き) | 最終見積書（accepted）1つが発注書1つに対応 |
| Order → License Key | 1:N | 1つの発注書から複数のライセンスキーを発行 |
| Order → Service Agreement | N:1 | 複数の発注書が1つの利用規約契約を共有 |
| Order → Invoice | 1:1 | 1つの発注書に対して1つの請求書を発行 |
| Deal → Order | 1:1 (間接) | Deal → accepted Quote → Order の経路で間接的に1:1 |

---

## 3. エンティティ詳細

### 3.1 商談（Deal）

商談は顧客との取引案件を表す最上位エンティティ。パイプライン管理の起点となる。

#### フィールド定義

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| deal_id | UUID | PK | 一意識別子 |
| deal_number | VARCHAR(50) | UNIQUE | 商談番号（自動採番: `DL-YYYYMM-XXXX`） |
| title | VARCHAR(200) | Yes | 商談名 |
| customer_name | VARCHAR(200) | Yes | 顧客名 |
| customer_contact | VARCHAR(200) | No | 担当者名 |
| customer_email | VARCHAR(200) | No | 連絡先メール |
| status | ENUM | Yes | ステータス（後述） |
| expected_amount | NUMERIC(18,2) | No | 見込み金額 |
| expected_close_date | DATE | No | 見込み成約日 |
| assigned_to | VARCHAR(200) | No | 担当営業 |
| notes | TEXT | No | メモ |
| metadata | JSONB | No | 拡張用メタデータ |
| created_at | TIMESTAMP | Auto | 作成日時 |
| updated_at | TIMESTAMP | Auto | 更新日時 |
| deleted_at | TIMESTAMP | No | 論理削除日時 |

#### ステータス遷移

```
open ──qualify──> qualified ──propose──> proposed ──win──> won ✓
  │                  │           │                   └─lose─> lost ✗
  └──────────────────┴───────────┴─── cancel ──> cancelled ✗
```

| ステータス | 説明 | 遷移先 |
|-----------|------|--------|
| `open` | 新規商談 | qualified, cancelled |
| `qualified` | ヒアリング完了・要件確認済み | proposed, cancelled |
| `proposed` | 見積書提出済み | won, lost, cancelled |
| `won` | 成約（発注書受領） | — (終了) |
| `lost` | 失注 | — (終了) |
| `cancelled` | キャンセル | — (終了) |

#### ビジネスルール

- BRD-01: 商談の編集は `open`, `qualified`, `proposed` 時のみ可能
- BRD-02: `won` への遷移は、紐づく見積書のうち1つが `accepted` かつ対応する Order が存在する場合のみ
- BRD-03: `won` / `lost` / `cancelled` の商談は削除不可（論理削除も不可）
- BRD-04: 削除は `open` ステータスのみ許可（論理削除）

---

### 3.2 見積書（Quote）— freee リンク管理

商談に紐づく見積書。**実体（明細・金額）はfreeeで管理**し、本モジュールではfreeeのURLリンクとメタ情報のみを保持する。

#### フィールド定義

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| quote_id | UUID | PK | 一意識別子 |
| deal_id | UUID | FK | 商談ID |
| revision | INTEGER | Yes | 版番号（同一商談内で自動インクリメント） |
| status | ENUM | Yes | ステータス（後述） |
| title | VARCHAR(300) | Yes | 見積書タイトル（例: "○○ライセンス見積 v2"） |
| freee_url | VARCHAR(1000) | Yes | freee見積書URL |
| freee_deal_id | VARCHAR(100) | No | freee側の取引ID（参照用） |
| amount | NUMERIC(18,2) | No | 見積金額（参考値、freee側が正） |
| valid_until | DATE | No | 有効期限 |
| notes | TEXT | No | 備考 |
| metadata | JSONB | No | 拡張用メタデータ |
| created_at | TIMESTAMP | Auto | 作成日時 |
| updated_at | TIMESTAMP | Auto | 更新日時 |
| deleted_at | TIMESTAMP | No | 論理削除日時 |

> **明細テーブルなし**: 明細はfreee側で管理するため、本モジュールでは保持しない。

#### ステータス遷移

```
draft ──send──> sent ──accept──> accepted ✓
  │                    └──reject──> rejected ✗
  └── delete (論理削除)
```

| ステータス | 説明 | 遷移先 |
|-----------|------|--------|
| `draft` | 下書き（編集可） | sent, deleted |
| `sent` | 顧客送付済み | accepted, rejected |
| `accepted` | 顧客承諾 | — (Order作成トリガー) |
| `rejected` | 顧客辞退 | — (終了) |

#### ビジネスルール

- BRQ-01: 見積書の編集は `draft` 時のみ可能
- BRQ-02: 同一商談内で `accepted` な見積書は最大1つ
- BRQ-03: 見積書の `revision` は商談内で自動インクリメント
- BRQ-04: `freee_url` は必須（freeeで作成した見積書のリンク）
- BRQ-05: 有効期限切れの見積書は `sent` → `accepted` 遷移を拒否

---

### 3.3 発注書（Order）— Google Drive / Box リンク管理

顧客からの正式発注。最終見積書（accepted quote）に基づいて1:1で作成される。**発注書の実体はGoogle DriveまたはBoxで管理**し、本モジュールではリンクとメタ情報を保持する。

#### フィールド定義

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| order_id | UUID | PK | 一意識別子 |
| order_number | VARCHAR(50) | UNIQUE | 発注番号（自動採番: `ORD-YYYYMM-XXXX`） |
| deal_id | UUID | FK | 商談ID（間接参照用） |
| quote_id | UUID | FK, UNIQUE | 見積書ID（1:1制約） |
| agreement_id | UUID | FK, nullable | 利用規約契約ID（N:1） |
| status | ENUM | Yes | ステータス（後述） |
| customer_name | VARCHAR(200) | Yes | 顧客名 |
| order_date | DATE | Yes | 発注日 |
| amount | NUMERIC(18,2) | No | 発注金額（参考値） |
| document_url | VARCHAR(1000) | Yes | 発注書ドキュメントURL |
| document_source | ENUM | Yes | ドキュメント保存先: `google_drive` \| `box` |
| payment_terms | VARCHAR(100) | No | 支払条件（例: "月末締め翌月末払い"） |
| notes | TEXT | No | 備考 |
| metadata | JSONB | No | 拡張用メタデータ |
| created_at | TIMESTAMP | Auto | 作成日時 |
| updated_at | TIMESTAMP | Auto | 更新日時 |
| deleted_at | TIMESTAMP | No | 論理削除日時 |

> **明細テーブルなし**: 発注内容はGoogle Drive / Box上のドキュメントで管理。

#### ステータス遷移

```
draft ──confirm──> confirmed ──fulfill──> fulfilled ──complete──> completed ✓
  │                   │
  └── delete          └──cancel──> cancelled ✗
```

| ステータス | 説明 | 遷移先 |
|-----------|------|--------|
| `draft` | 下書き（見積書承諾後の自動作成） | confirmed, deleted |
| `confirmed` | 発注確定 | fulfilled, cancelled |
| `fulfilled` | 納品完了（ライセンス全発行） | completed |
| `completed` | 完了（請求書入金済み） | — (終了) |
| `cancelled` | キャンセル | — (終了) |

#### ビジネスルール

- BRO-01: Order は accepted Quote からのみ作成可能（`POST /orders/from-quote`）
- BRO-02: `quote_id` に UNIQUE 制約 → 同一見積書から複数発注不可
- BRO-03: `confirmed` 時に利用規約契約（agreement_id）が必須
- BRO-04: `fulfilled` への遷移条件: 全ライセンスキーが `active` ステータス
- BRO-05: `completed` への遷移条件: `fulfilled` かつ紐づく請求書が `paid`
- BRO-06: `document_url` + `document_source` は必須

---

### 3.4 ライセンスキー（License Key）

発注書に基づいて発行されるソフトウェアライセンス。1つの発注から複数キーを発行可能（例: 10ユーザーライセンス → 10キー、または製品別にキー発行）。

#### フィールド定義

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| license_key_id | UUID | PK | 一意識別子 |
| order_id | UUID | FK | 発注書ID |
| product_code | VARCHAR(100) | No | 製品コード（任意の識別子） |
| key_value | VARCHAR(500) | UNIQUE | ライセンスキー文字列 |
| product_name | VARCHAR(200) | Yes | 製品名 |
| license_type | ENUM | Yes | ライセンス種別 |
| status | ENUM | Yes | ステータス |
| issued_at | TIMESTAMP | Yes | 発行日時 |
| expires_at | TIMESTAMP | No | 有効期限（null = 無期限） |
| activated_at | TIMESTAMP | No | アクティベーション日時 |
| revoked_at | TIMESTAMP | No | 失効日時 |
| revoke_reason | TEXT | No | 失効理由 |
| metadata | JSONB | No | 拡張用メタデータ |
| created_at | TIMESTAMP | Auto | 作成日時 |
| updated_at | TIMESTAMP | Auto | 更新日時 |

#### ライセンス種別

| 種別 | 説明 |
|------|------|
| `perpetual` | 永続ライセンス |
| `subscription` | サブスクリプション（期間ライセンス） |
| `trial` | 試用版 |
| `oem` | OEM ライセンス |

#### ステータス遷移

```
issued ──activate──> active ──expire──> expired
   │                   │
   │                   └──revoke──> revoked ✗
   └──revoke──> revoked ✗
```

| ステータス | 説明 | 遷移先 |
|-----------|------|--------|
| `issued` | 発行済み（未アクティベーション） | active, revoked |
| `active` | アクティベーション済み | expired, revoked |
| `expired` | 有効期限切れ | — (終了、renewal で新キー発行) |
| `revoked` | 失効（手動 or 契約違反） | — (終了) |

#### ビジネスルール

- BRL-01: ライセンスキー文字列はシステムが自動生成（UUID v4 or カスタムフォーマット）
- BRL-02: Order が `confirmed` 以降でのみ発行可能
- BRL-03: `subscription` タイプは `expires_at` 必須
- BRL-04: `revoked` キーの再有効化は不可（新規発行で対応）
- BRL-05: 発行数に上限はない（発注書の内容は外部ドキュメントで管理）
- BRL-06: 全キーが `active` になったら Order を `fulfilled` に遷移可能

---

### 3.5 利用規約契約（Service Agreement）— Google Drive / Box リンク管理

利用規約・サービス契約書。複数の発注書が同一契約を共有できる（例: 同一顧客の追加発注は既存契約に紐づく）。**契約書の実体はGoogle DriveまたはBoxで管理。**

#### フィールド定義

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| agreement_id | UUID | PK | 一意識別子 |
| agreement_number | VARCHAR(50) | UNIQUE | 契約番号（自動採番: `SA-YYYYMM-XXXX`） |
| title | VARCHAR(300) | Yes | 契約名 |
| customer_name | VARCHAR(200) | Yes | 契約者名 |
| version | VARCHAR(20) | Yes | 規約バージョン（例: "v2.1"） |
| status | ENUM | Yes | ステータス |
| effective_date | DATE | Yes | 契約開始日 |
| expiry_date | DATE | No | 契約終了日（null = 無期限） |
| auto_renew | BOOLEAN | No | 自動更新フラグ（デフォルト: false） |
| document_url | VARCHAR(1000) | Yes | 契約書ドキュメントURL |
| document_source | ENUM | Yes | ドキュメント保存先: `google_drive` \| `box` |
| signed_at | TIMESTAMP | No | 締結日時 |
| signed_by | VARCHAR(200) | No | 締結者名 |
| notes | TEXT | No | 備考 |
| metadata | JSONB | No | 拡張用メタデータ |
| created_at | TIMESTAMP | Auto | 作成日時 |
| updated_at | TIMESTAMP | Auto | 更新日時 |
| deleted_at | TIMESTAMP | No | 論理削除日時 |

#### ステータス遷移

```
draft ──send──> sent ──sign──> active ──expire──> expired
  │                              │
  └── delete                     └──terminate──> terminated ✗
```

| ステータス | 説明 | 遷移先 |
|-----------|------|--------|
| `draft` | 下書き | sent, deleted |
| `sent` | 顧客に送付済み（署名待ち） | active, draft(差戻し) |
| `active` | 有効（締結済み） | expired, terminated |
| `expired` | 期限切れ | — (auto_renew = true なら新版を自動作成) |
| `terminated` | 中途解約 | — (終了) |

#### ビジネスルール

- BRA-01: `active` な契約のみ Order に紐づけ可能
- BRA-02: `terminated` / `expired` 時、紐づく Order のライセンスキーに影響しない（既発行分は有効）
- BRA-03: `version` は改版管理用（同一顧客で複数版が存在可能）
- BRA-04: 締結（sign）時に `signed_at`, `signed_by` が必須
- BRA-05: `document_url` + `document_source` は必須

---

### 3.6 請求書（Invoice）— freee リンク管理

発注書に基づく請求書。**実体（明細・金額・仕訳）はfreeeで管理**し、本モジュールではfreeeのURLリンクとメタ情報のみを保持する。

#### フィールド定義

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| pipeline_invoice_id | UUID | PK | 一意識別子 |
| order_id | UUID | FK, UNIQUE | 発注書ID（1:1制約） |
| status | ENUM | Yes | ステータス |
| title | VARCHAR(300) | Yes | 請求書タイトル |
| freee_url | VARCHAR(1000) | Yes | freee請求書URL |
| freee_invoice_id | VARCHAR(100) | No | freee側の請求書ID（参照用） |
| amount | NUMERIC(18,2) | No | 請求金額（参考値、freee側が正） |
| invoice_date | DATE | No | 請求日 |
| due_date | DATE | No | 支払期限 |
| notes | TEXT | No | 備考 |
| metadata | JSONB | No | 拡張用メタデータ |
| created_at | TIMESTAMP | Auto | 作成日時 |
| updated_at | TIMESTAMP | Auto | 更新日時 |
| deleted_at | TIMESTAMP | No | 論理削除日時 |

> **明細テーブルなし / 仕訳連携なし**: 明細・仕訳はfreee側で管理するため、本モジュールでは保持しない。

#### ステータス遷移

```
draft ──send──> sent ──pay──> paid ✓
  │                    │
  └── delete           └──void──> voided ✗
```

| ステータス | 説明 | 遷移先 |
|-----------|------|--------|
| `draft` | 下書き（freeeリンク登録済み） | sent, deleted |
| `sent` | 送付済み | paid, voided |
| `paid` | 入金済み | — (終了、Order を completed に遷移) |
| `voided` | 無効化（取消） | — (終了) |

> **仕訳連携なし**: 売上計上・入金仕訳はfreee側で管理。本モジュールはステータス管理のみ。

#### ビジネスルール

- BRI-01: Invoice は Order が `confirmed` 以降で作成可能
- BRI-02: `order_id` に UNIQUE 制約 → 同一発注から複数請求不可
- BRI-03: `freee_url` は必須（freeeで作成した請求書のリンク）
- BRI-04: `paid` 時に紐づく Order の `completed` 遷移をトリガー（fulfilled 条件も確認）

---

## 4. パイプライン全体フロー

### 4.1 正常フロー（Happy Path）

```
[1] 商談作成 (open)
      │
      ▼
[2] 見積書作成 (draft) ──提出──> (submitted) ──承認──> (approved) ──送付──> (sent)
      │                                                                    │
      │  ※ 修正が必要なら新revision作成                                       │
      │                                                                    ▼
      │                                                           顧客承諾 (accepted)
      │                                                                    │
      ▼                                                                    ▼
[3] 商談 → proposed                                              [4] 発注書自動作成 (draft)
                                                                           │
                                                                    ┌──────┼──────┐
                                                                    ▼      ▼      ▼
                                                              [5] 利用規約  [6] 確定  [7] 請求書作成
                                                              契約を紐づけ (confirmed)  (draft)
                                                                           │
                                                                           ▼
                                                                  [8] ライセンスキー発行
                                                                     (issued → active)
                                                                           │
                                                                           ▼
                                                                  [9] 全キー active
                                                                     → Order: fulfilled
                                                                           │
                                                                           ▼
                                                                 [10] 請求書送付 (sent)
                                                                     → freee側で売上計上
                                                                           │
                                                                           ▼
                                                                 [11] 入金確認 (paid)
                                                                     → freee側で入金消込
                                                                     → Order: completed
                                                                     → Deal: won
```

### 4.2 異常・例外フロー

| ケース | 処理 |
|--------|------|
| 見積辞退 | Quote → rejected, 新 Quote 作成可能 |
| 発注キャンセル | Order → cancelled, ライセンスキー全 revoke |
| 請求書無効化 | Invoice → voided, freee側で対応 |
| 契約中途解約 | Agreement → terminated, 既存ライセンスは有効継続 |
| ライセンス失効 | License → revoked, Order ステータスには影響しない（個別管理） |

---

## 5. API エンドポイント設計

### 5.1 商談 API

| Method | Path | 説明 |
|--------|------|------|
| POST | `/pipeline/deals` | 商談作成 |
| GET | `/pipeline/deals` | 商談一覧 |
| GET | `/pipeline/deals/:id` | 商談詳細 |
| PUT | `/pipeline/deals/:id` | 商談更新 |
| DELETE | `/pipeline/deals/:id` | 商談削除（open のみ） |
| POST | `/pipeline/deals/:id/qualify` | qualified へ遷移 |
| POST | `/pipeline/deals/:id/propose` | proposed へ遷移 |
| POST | `/pipeline/deals/:id/win` | won へ遷移 |
| POST | `/pipeline/deals/:id/lose` | lost へ遷移 |
| POST | `/pipeline/deals/:id/cancel` | cancelled へ遷移 |
| GET | `/pipeline/deals/:id/quotes` | 商談に紐づく見積書一覧 |

### 5.2 見積書 API

| Method | Path | 説明 |
|--------|------|------|
| POST | `/pipeline/quotes` | 見積書作成（deal_id 必須） |
| GET | `/pipeline/quotes` | 見積書一覧 |
| GET | `/pipeline/quotes/:id` | 見積書詳細 |
| PUT | `/pipeline/quotes/:id` | 見積書更新（draft のみ） |
| DELETE | `/pipeline/quotes/:id` | 見積書削除（draft のみ） |
| POST | `/pipeline/quotes/:id/send` | sent へ遷移 |
| POST | `/pipeline/quotes/:id/accept` | accepted へ遷移 → Order 自動作成 |
| POST | `/pipeline/quotes/:id/reject` | rejected へ遷移 |
| POST | `/pipeline/quotes/:id/revise` | 新 revision の draft を作成 |

### 5.3 発注書 API

| Method | Path | 説明 |
|--------|------|------|
| POST | `/pipeline/orders/from-quote` | 見積書から発注書作成 |
| GET | `/pipeline/orders` | 発注書一覧 |
| GET | `/pipeline/orders/:id` | 発注書詳細（ライセンスキー・請求書含む） |
| PUT | `/pipeline/orders/:id` | 発注書更新（draft のみ） |
| DELETE | `/pipeline/orders/:id` | 発注書削除（draft のみ） |
| POST | `/pipeline/orders/:id/confirm` | confirmed へ遷移 |
| POST | `/pipeline/orders/:id/fulfill` | fulfilled へ遷移（条件チェック） |
| POST | `/pipeline/orders/:id/complete` | completed へ遷移（条件チェック） |
| POST | `/pipeline/orders/:id/cancel` | cancelled へ遷移 |

### 5.4 ライセンスキー API

| Method | Path | 説明 |
|--------|------|------|
| POST | `/pipeline/orders/:orderId/licenses` | ライセンスキー発行 |
| GET | `/pipeline/orders/:orderId/licenses` | 発注書のライセンスキー一覧 |
| GET | `/pipeline/licenses/:id` | ライセンスキー詳細 |
| POST | `/pipeline/licenses/:id/activate` | active へ遷移 |
| POST | `/pipeline/licenses/:id/revoke` | revoked へ遷移 |
| GET | `/pipeline/licenses` | ライセンスキー全件検索 |

### 5.5 利用規約契約 API

| Method | Path | 説明 |
|--------|------|------|
| POST | `/pipeline/agreements` | 契約作成 |
| GET | `/pipeline/agreements` | 契約一覧 |
| GET | `/pipeline/agreements/:id` | 契約詳細（紐づく発注書一覧含む） |
| PUT | `/pipeline/agreements/:id` | 契約更新（draft のみ） |
| DELETE | `/pipeline/agreements/:id` | 契約削除（draft のみ） |
| POST | `/pipeline/agreements/:id/send` | sent へ遷移 |
| POST | `/pipeline/agreements/:id/sign` | active へ遷移 |
| POST | `/pipeline/agreements/:id/terminate` | terminated へ遷移 |

### 5.6 請求書 API

| Method | Path | 説明 |
|--------|------|------|
| POST | `/pipeline/invoices` | 請求書リンク登録（order_id + freee_url 必須） |
| GET | `/pipeline/invoices` | 請求書一覧 |
| GET | `/pipeline/invoices/:id` | 請求書詳細 |
| PUT | `/pipeline/invoices/:id` | 請求書更新（draft のみ） |
| DELETE | `/pipeline/invoices/:id` | 請求書削除（draft のみ） |
| POST | `/pipeline/invoices/:id/send` | sent へ遷移 |
| POST | `/pipeline/invoices/:id/pay` | paid へ遷移 → Order completed トリガー |
| POST | `/pipeline/invoices/:id/void` | voided へ遷移 |
| GET | `/pipeline/invoices/receivables` | 未入金請求書一覧 |

### 5.7 パイプライン横断 API

| Method | Path | 説明 |
|--------|------|------|
| GET | `/pipeline/deals/:id/timeline` | 商談の全履歴（見積〜入金） |
| GET | `/pipeline/summary` | パイプラインサマリー統計 |

---

## 6. 既存モジュールとの関係

### 6.1 独立モジュールとしての設計方針

本モジュールは既存の `quotes`, `invoices`, `purchase-orders` モジュールとは**独立**して動作する。理由:

1. **エンティティ間のリレーション管理が主目的** — 既存モジュールは個別書面の管理に特化しており、パイプライン全体のトレーサビリティを持たない
2. **商談・ライセンスキー・契約は新規概念** — 既存モジュールに存在しない
3. **一貫した `/pipeline/*` 名前空間** — 混乱を防ぐ

### 6.2 外部サービス連携

| 連携先 | 方法 | 対象エンティティ |
|--------|------|----------------|
| freee | URLリンク保存（`freee_url`） | 見積書、請求書 |
| Google Drive | URLリンク保存（`document_url`） | 発注書、利用規約契約 |
| Box | URLリンク保存（`document_url`） | 発注書、利用規約契約 |
| 認証・認可 | コア middleware を継承（JWT/API Key + RBAC） | 全エンティティ |

> **注意**: 本モジュールは仕訳連携を行わない。仕訳（売上計上・入金消込）はfreee側で管理する。

### 6.3 依存関係

```
dependencies: []  // コアのみに依存、他モジュールへの依存なし
```

---

## 7. DB テーブル一覧

| # | テーブル名 | 説明 | 行数想定 |
|---|-----------|------|---------|
| 1 | `pipeline_deals` | 商談 | 中 |
| 2 | `pipeline_quotes` | 見積書（freeeリンク） | 中 |
| 3 | `pipeline_orders` | 発注書（Google Drive/Boxリンク） | 中 |
| 4 | `pipeline_license_keys` | ライセンスキー（実データ管理） | 多 |
| 5 | `pipeline_agreements` | 利用規約契約（Google Drive/Boxリンク） | 少 |
| 6 | `pipeline_invoices` | 請求書（freeeリンク） | 中 |

計 6 テーブル。全テーブルに `pipeline_` プレフィックスを付与し、既存テーブルとの名前衝突を回避。
明細テーブル（quote_lines, order_lines, invoice_lines）は削除 — 明細は外部サービス（freee / Google Drive / Box）で管理。

---

## 8. 権限モデル

コアの RBAC（4ロール）をそのまま適用:

| 操作 | admin | editor | viewer | ai_agent |
|------|-------|--------|--------|----------|
| 商談・見積・発注 CRUD | ✓ | ✓ | R | R |
| ステータス遷移 | ✓ | ✓ | ✗ | ✗ |
| ライセンスキー発行 | ✓ | ✓ | ✗ | ✗ |
| 契約締結 | ✓ | ✗ | ✗ | ✗ |
| 請求書送付・入金 | ✓ | ✓ | ✗ | ✗ |
| パイプラインサマリー | ✓ | ✓ | ✓ | ✓ |

---

## 9. 非機能要件

| 項目 | 要件 |
|------|------|
| パフォーマンス | パイプライン一覧 API: 200ms以内（100件取得時） |
| データ整合性 | 全ステータス遷移はトランザクション内で実行 |
| 監査証跡 | 全操作をコアの audit_logs に記録 |
| ライセンスキーのセキュリティ | key_value は暗号論的乱数で生成、一覧APIでは部分マスク表示 |
| 採番の一意性 | `*_number` フィールドは UNIQUE 制約 + リトライロジック |
| 論理削除 | `deleted_at` による論理削除、物理削除は行わない |
| 自動番号採番 | `{PREFIX}-YYYYMM-{4桁連番}` 形式、月ごとにリセット |

---

## 10. 将来拡張の余地

| 拡張 | 説明 |
|------|------|
| 電子署名連携 | DocuSign / CloudSign 等との連携で契約締結を電子化 |
| ライセンス認証API | 外部認証サーバーとの連携でリアルタイム認証 |
| 自動更新処理 | サブスクリプションの自動更新 → 新Order + 新Invoice 自動作成 |
| CRM連携 | Salesforce 等の外部CRMとの商談同期 |
| テンプレート | 見積書・契約書のテンプレート管理 |
| 承認ワークフロー | 金額に応じた多段階承認フロー |
| PDF生成 | 各書面のPDF出力 |
