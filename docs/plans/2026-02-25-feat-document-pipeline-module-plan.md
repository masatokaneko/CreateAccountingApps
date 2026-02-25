---
title: "feat: 書面管理モジュール（Document Pipeline）実装"
type: feat
date: 2026-02-25
---

# feat: 書面管理モジュール（Document Pipeline）実装

## Overview

商談からライセンスキー発行・請求までの販売プロセスを一元管理する書面管理モジュール。外部書面（freee / Google Drive / Box）へのリンクとエンティティ間のリレーション管理に特化し、ライセンスキーのみ実データを台帳管理する。

**設計思想**: 明細行・金額計算・仕訳連携は外部サービス（freee）に委譲。本モジュールは「パイプラインのトレーサビリティ」と「ライセンスキー台帳」に集中する。

## Requirements Reference

- **要件定義**: `docs/03_requirements/07_document-pipeline-requirements.md`

## Technical Approach

### Architecture

既存モジュールパターン（`packages/modules/quotes/` 等）に完全準拠:

```
packages/modules/document-pipeline/
  package.json
  tsconfig.json
  src/
    index.ts                          # defineModule() エントリポイント
    standalone.ts                     # 単体起動用
    routes.ts                         # Hono ルート定義
    db/
      connection.ts                   # CoreClient holder
      schema.ts                       # Drizzle テーブル定義 (6テーブル)
    validators/
      deal.schema.ts                  # 商談バリデーション
      quote.schema.ts                 # 見積書リンクバリデーション
      order.schema.ts                 # 発注書バリデーション
      license-key.schema.ts           # ライセンスキーバリデーション
      agreement.schema.ts             # 利用規約契約バリデーション
      invoice.schema.ts               # 請求書リンクバリデーション
      __tests__/
        deal.schema.test.ts
        quote.schema.test.ts
        order.schema.test.ts
        license-key.schema.test.ts
        agreement.schema.test.ts
        invoice.schema.test.ts
    services/
      deal.service.ts                 # 商談ビジネスロジック
      quote.service.ts                # 見積書リンク管理
      order.service.ts                # 発注書管理 + カスケード処理
      license-key.service.ts          # ライセンスキー台帳管理
      agreement.service.ts            # 利用規約契約管理
      invoice.service.ts              # 請求書リンク管理
    repositories/
      deal.repo.ts
      quote.repo.ts
      order.repo.ts
      license-key.repo.ts
      agreement.repo.ts
      invoice.repo.ts
```

### ERD

```mermaid
erDiagram
    pipeline_deals ||--o{ pipeline_quotes : "1:N"
    pipeline_quotes ||--o| pipeline_orders : "1:1 (accepted only)"
    pipeline_orders }o--|| pipeline_agreements : "N:1"
    pipeline_orders ||--o{ pipeline_license_keys : "1:N"
    pipeline_orders ||--o| pipeline_invoices : "1:1"

    pipeline_deals {
        uuid deal_id PK
        varchar deal_number UK
        varchar title
        varchar customer_name
        varchar status
        numeric expected_amount
        timestamp deleted_at
    }

    pipeline_quotes {
        uuid quote_id PK
        uuid deal_id FK
        int revision
        varchar status
        varchar title
        varchar freee_url
        numeric amount
        timestamp deleted_at
    }

    pipeline_orders {
        uuid order_id PK
        varchar order_number UK
        uuid quote_id FK_UK
        uuid agreement_id FK
        varchar status
        varchar customer_name
        varchar document_url
        varchar document_source
        numeric amount
        timestamp deleted_at
    }

    pipeline_license_keys {
        uuid license_key_id PK
        uuid order_id FK
        varchar key_value UK
        varchar product_name
        varchar license_type
        varchar status
        timestamp expires_at
    }

    pipeline_agreements {
        uuid agreement_id PK
        varchar agreement_number UK
        varchar title
        varchar status
        varchar document_url
        varchar document_source
        timestamp deleted_at
    }

    pipeline_invoices {
        uuid pipeline_invoice_id PK
        uuid order_id FK_UK
        varchar status
        varchar title
        varchar freee_url
        numeric amount
        timestamp deleted_at
    }
```

### SpecFlow分析からの設計判断

| # | 指摘 | 判断 |
|---|------|------|
| C-01 | Quote ステータス不整合 | `draft, sent, accepted, rejected` の4つに統一。submit/approve API を削除（freee側で承認管理） |
| C-02 | order_line_id 参照先なし | `order_line_id` → `product_code`（任意文字列）に変更。明細テーブルなし |
| C-03 | 同時 accept の競合 | DB 部分ユニーク制約 `(deal_id) WHERE status = 'accepted'` + トランザクション |
| C-04 | Deal won タイミング | BRD-02 を正とする（Order 存在時点で won 可能）。自動遷移はしない |
| C-05 | Invoice paid → Order completed | 同一トランザクション。Order が fulfilled でない場合は Invoice のみ paid に |
| C-06 | License Key の deleted_at | なし。revoke のみ対応（issued 時は物理削除可） |
| M-05 | voided 後の再発行 | 部分ユニーク制約 `(order_id) WHERE status != 'voided'` |
| M-04 | fulfilled 条件が厳しい | 「全キーが `issued` or `active`」に緩和（少なくとも全発行済み） |

---

## Implementation Phases

### Phase 1: 基盤セットアップ + DBスキーマ

**目標**: モジュールの骨格を作り、6テーブルをDBに反映する

#### タスク

- [x] `packages/modules/document-pipeline/package.json` 作成
- [x] `packages/modules/document-pipeline/tsconfig.json` 作成
- [x] `packages/modules/document-pipeline/src/db/connection.ts` 作成（setClient/getDb/getClient）
- [x] `packages/modules/document-pipeline/src/db/schema.ts` 作成（6テーブル + インデックス）
  - `pipeline_deals` — ステータス: open/qualified/proposed/won/lost/cancelled
  - `pipeline_quotes` — ステータス: draft/sent/accepted/rejected、部分ユニーク制約 (deal_id) WHERE status='accepted'
  - `pipeline_orders` — ステータス: draft/confirmed/fulfilled/completed/cancelled、UNIQUE(quote_id)
  - `pipeline_license_keys` — ステータス: issued/active/expired/revoked、UNIQUE(key_value)
  - `pipeline_agreements` — ステータス: draft/sent/active/expired/terminated
  - `pipeline_invoices` — ステータス: draft/sent/paid/voided、部分ユニーク (order_id) WHERE status!='voided'
- [x] `packages/modules/document-pipeline/src/index.ts` 作成（defineModule エントリポイント）
- [x] `packages/modules/document-pipeline/src/standalone.ts` 作成
- [x] `packages/modules/document-pipeline/src/routes.ts` 作成（空のHonoルート）
- [x] `packages/core/src/accounting.config.ts` に `'document-pipeline'` 追加
- [x] `package.json`（ルート）のtest:modules, typecheckスクリプトに workspace 追加
- [x] `npm install` でワークスペース登録
- [x] `npm run typecheck` 通過確認

**Codex レビュー**: Phase 1 完了後、スキーマ定義と module 構造を Codex レビュー

---

### Phase 2: バリデータ + テスト

**目標**: 全6エンティティのZodスキーマとユニットテスト

#### タスク

- [x] `src/validators/deal.schema.ts` — createDealSchema, updateDealSchema
  - status enum, customer_name, title, expected_amount (optional), expected_close_date (optional)
- [x] `src/validators/quote.schema.ts` — createQuoteSchema, updateQuoteSchema
  - deal_id (uuid), freee_url (url), title, amount (optional), valid_until (optional)
- [x] `src/validators/order.schema.ts` — createOrderFromQuoteSchema, updateOrderSchema
  - quote_id (uuid), document_url (url), document_source (enum: google_drive/box), amount (optional)
- [x] `src/validators/license-key.schema.ts` — createLicenseKeySchema
  - order_id (uuid), product_name, license_type (enum: perpetual/subscription/trial/oem), expires_at (optional)
- [x] `src/validators/agreement.schema.ts` — createAgreementSchema, updateAgreementSchema
  - document_url (url), document_source (enum), effective_date, expiry_date (optional), auto_renew (boolean)
- [x] `src/validators/invoice.schema.ts` — createInvoiceSchema, updateInvoiceSchema
  - order_id (uuid), freee_url (url), title, amount (optional), invoice_date, due_date
- [x] `src/validators/__tests__/deal.schema.test.ts` — 正常/異常ケース各5+
- [x] `src/validators/__tests__/quote.schema.test.ts`
- [x] `src/validators/__tests__/order.schema.test.ts`
- [x] `src/validators/__tests__/license-key.schema.test.ts`
- [x] `src/validators/__tests__/agreement.schema.test.ts`
- [x] `src/validators/__tests__/invoice.schema.test.ts`
- [x] `npm run test -w packages/modules/document-pipeline` 全テスト通過

**Codex レビュー**: バリデータの網羅性、SDKの amountSchema/dateSchema 活用、snake_case フィールド命名

---

### Phase 3: リポジトリ層

**目標**: 全6エンティティのデータアクセス層

#### タスク（各リポジトリ共通メソッド: findAll, findById, create, update, updateStatus, softDelete）

- [x] `src/repositories/deal.repo.ts`
  - findAll (status, customer_name, date_from/to フィルタ, ページネーション)
  - findById, create, update, updateStatus, softDelete
- [x] `src/repositories/quote.repo.ts`
  - findAll, findById, findByDealId, create, update, updateStatus, softDelete
  - findAcceptedByDealId（部分ユニーク検証用）
- [x] `src/repositories/order.repo.ts`
  - findAll, findById, findByQuoteId, create, update, updateStatus, softDelete
  - 自動採番: generateOrderNumber (ORD-YYYYMM-XXXX)
- [x] `src/repositories/license-key.repo.ts`
  - findAll, findById, findByOrderId, create, updateStatus
  - generateKeyValue（crypto.randomUUID ベース）
  - countByOrderId（発行数カウント）
- [x] `src/repositories/agreement.repo.ts`
  - findAll, findById, create, update, updateStatus, softDelete
  - 自動採番: generateAgreementNumber (SA-YYYYMM-XXXX)
- [x] `src/repositories/invoice.repo.ts`
  - findAll, findById, findByOrderId, create, update, updateStatus, softDelete
  - findReceivables（未入金一覧: status='sent'）

**共通パターン**:
- `getDb() as any` でDB接続取得
- `deleted_at IS NULL` フィルタを全 findAll/findById に適用（License Key 除く）
- `ilike` でテキスト部分一致検索
- `returning()` で結果返却
- 自動採番: `SELECT MAX(number) WHERE number LIKE 'PREFIX-YYYYMM-%'` + UNIQUE制約リトライ

**Codex レビュー**: クエリの型安全性、deleted_at フィルタの漏れ、SQL インジェクション

---

### Phase 4: サービス層

**目標**: ビジネスロジックとステータス遷移

#### タスク

- [x] `src/services/deal.service.ts`
  - createDeal, updateDeal, deleteDeal（openのみ）
  - qualify (open→qualified), propose (qualified→proposed)
  - win (proposed→won, 条件: accepted Quote + Order 存在), lose, cancel
- [x] `src/services/quote.service.ts`
  - createQuote (deal_id必須, revision自動インクリメント)
  - updateQuote (draftのみ), deleteQuote (draftのみ)
  - send (draft→sent), accept (sent→accepted + Order自動作成, 部分ユニーク検証)
  - reject (sent→rejected), revise (新revision作成)
  - valid_until チェック: accept 時に期限切れなら拒否
- [x] `src/services/order.service.ts`
  - createFromQuote (accepted Quote必須, document_url/document_source必須)
  - updateOrder (draftのみ), deleteOrder (draftのみ)
  - confirm (draft→confirmed, agreement_id必須)
  - fulfill (confirmed→fulfilled, 条件: 全License Key が issued or active)
  - complete (fulfilled→completed, 条件: 紐づくInvoiceがpaid)
  - cancel (confirmed→cancelled, カスケード: 全License Key revoke)
- [x] `src/services/license-key.service.ts`
  - issueLicenseKey (Order confirmed以降, key_value自動生成)
  - activate (issued→active), revoke (issued/active→revoked, revoke_reason必須)
  - subscription タイプ: expires_at 必須バリデーション
  - issued ステータスのキーは物理削除可
- [x] `src/services/agreement.service.ts`
  - createAgreement, updateAgreement (draftのみ), deleteAgreement (draftのみ)
  - send (draft→sent), sign (sent→active, signed_at/signed_by必須)
  - terminate (active→terminated)
- [x] `src/services/invoice.service.ts`
  - createInvoice (Order confirmed以降, freee_url必須)
  - updateInvoice (draftのみ), deleteInvoice (draftのみ)
  - send (draft→sent), pay (sent→paid, Order.complete カスケードトリガー)
  - void (sent→voided)

**カスケード処理の整理**:

```
Quote.accept → Order 自動作成 (draft)
Order.cancel → 全 LicenseKey.revoke (revoke_reason: 'order_cancelled')
Invoice.pay  → if Order.fulfilled then Order.complete
```

**Codex レビュー**: ステータス遷移の前提条件検証、トランザクション境界、エラーハンドリング

---

### Phase 5: ルート定義 + 統合

**目標**: 全APIエンドポイントを実装し、モジュールとして動作確認

#### タスク

- [x] `src/routes.ts` — 全エンドポイント実装

```typescript
// Deal (11 endpoints)
POST   /pipeline/deals                      requireRole('admin','editor')
GET    /pipeline/deals                      (viewer可)
GET    /pipeline/deals/:id                  (viewer可)
PUT    /pipeline/deals/:id                  requireRole('admin','editor')
DELETE /pipeline/deals/:id                  requireRole('admin','editor')
POST   /pipeline/deals/:id/qualify          requireRole('admin','editor')
POST   /pipeline/deals/:id/propose          requireRole('admin','editor')
POST   /pipeline/deals/:id/win              requireRole('admin','editor')
POST   /pipeline/deals/:id/lose             requireRole('admin','editor')
POST   /pipeline/deals/:id/cancel           requireRole('admin','editor')
GET    /pipeline/deals/:id/quotes           (viewer可)

// Quote (7 endpoints)
POST   /pipeline/quotes                     requireRole('admin','editor')
GET    /pipeline/quotes                     (viewer可)
GET    /pipeline/quotes/:id                 (viewer可)
PUT    /pipeline/quotes/:id                 requireRole('admin','editor')
DELETE /pipeline/quotes/:id                 requireRole('admin','editor')
POST   /pipeline/quotes/:id/send            requireRole('admin','editor')
POST   /pipeline/quotes/:id/accept          requireRole('admin','editor')
POST   /pipeline/quotes/:id/reject          requireRole('admin','editor')
POST   /pipeline/quotes/:id/revise          requireRole('admin','editor')

// Order (8 endpoints)
POST   /pipeline/orders/from-quote          requireRole('admin','editor')
GET    /pipeline/orders                     (viewer可)
GET    /pipeline/orders/:id                 (viewer可)
PUT    /pipeline/orders/:id                 requireRole('admin','editor')
DELETE /pipeline/orders/:id                 requireRole('admin','editor')
POST   /pipeline/orders/:id/confirm         requireRole('admin','editor')
POST   /pipeline/orders/:id/fulfill         requireRole('admin','editor')
POST   /pipeline/orders/:id/complete        requireRole('admin','editor')
POST   /pipeline/orders/:id/cancel          requireRole('admin','editor')

// License Key (6 endpoints)
POST   /pipeline/orders/:orderId/licenses   requireRole('admin','editor')
GET    /pipeline/orders/:orderId/licenses   (viewer可)
GET    /pipeline/licenses                   (viewer可)
GET    /pipeline/licenses/:id               (viewer可)
POST   /pipeline/licenses/:id/activate      requireRole('admin','editor')
POST   /pipeline/licenses/:id/revoke        requireRole('admin','editor')

// Agreement (7 endpoints)
POST   /pipeline/agreements                 requireRole('admin','editor')
GET    /pipeline/agreements                 (viewer可)
GET    /pipeline/agreements/:id             (viewer可)
PUT    /pipeline/agreements/:id             requireRole('admin','editor')
DELETE /pipeline/agreements/:id             requireRole('admin','editor')
POST   /pipeline/agreements/:id/send        requireRole('admin','editor')
POST   /pipeline/agreements/:id/sign        requireRole('admin')
POST   /pipeline/agreements/:id/terminate   requireRole('admin','editor')

// Invoice (8 endpoints)
POST   /pipeline/invoices                   requireRole('admin','editor')
GET    /pipeline/invoices                   (viewer可)
GET    /pipeline/invoices/:id               (viewer可)
PUT    /pipeline/invoices/:id               requireRole('admin','editor')
DELETE /pipeline/invoices/:id               requireRole('admin','editor')
POST   /pipeline/invoices/:id/send          requireRole('admin','editor')
POST   /pipeline/invoices/:id/pay           requireRole('admin','editor')
POST   /pipeline/invoices/:id/void          requireRole('admin','editor')
GET    /pipeline/invoices/receivables       (viewer可)

// Cross-entity (2 endpoints)
GET    /pipeline/deals/:id/timeline         (viewer可)
GET    /pipeline/summary                    (viewer可)
```

- [x] 全ルートに `c.set('audit', {...})` 設定
- [x] `packages/core/src/accounting.config.ts` に登録済みを確認
- [ ] `npm run dev:core` で起動 → モジュールロード確認
- [ ] curl / httpie で主要エンドポイントの手動動作確認

**Codex レビュー**: 全ルートのRBAC設定、validate ミドルウェア適用、audit設定の漏れ

---

### Phase 6: typecheck + テスト + 最終レビュー

**目標**: 品質ゲート通過

#### タスク

- [x] `npm run typecheck` — 全パッケージ通過
- [x] `npm run test -w packages/modules/document-pipeline` — 全テスト通過
- [x] `npm run lint` — ESLint 通過
- [x] Codex **最終レビュー** — 以下の観点で全ファイルレビュー:
  - コーディング規約準拠
  - セキュリティ（入力バリデーション、認証・認可）
  - 既存パターンとの一貫性（Routes → Services → Repositories）
  - エラーハンドリング
  - 型安全性

---

## Acceptance Criteria

### Functional Requirements

- [x] 6エンティティ（Deal, Quote, Order, LicenseKey, Agreement, Invoice）のCRUD動作
- [x] 全ステータス遷移が前提条件を検証した上で正しく動作
- [x] Quote accept → Order 自動作成
- [x] Order cancel → 全 LicenseKey 自動 revoke
- [x] Invoice pay → Order completed カスケード（fulfilled条件下）
- [x] 同一 Deal で accepted Quote は最大1つ（DB制約 + サービス層検証）
- [x] 同一 Quote から Order は最大1つ（UNIQUE制約）
- [x] 同一 Order から Invoice は最大1つ（部分UNIQUE制約、voided除外）
- [x] ライセンスキーの自動生成（crypto.randomUUID）
- [x] 自動採番（ORD-YYYYMM-XXXX, SA-YYYYMM-XXXX）

### Non-Functional Requirements

- [x] `npm run typecheck` 通過
- [x] `npm run test` 通過（バリデータテスト 6ファイル以上）
- [x] `npm run lint` 通過
- [x] Codex コードレビュー通過

### Quality Gates

- [x] 全 Phase で Codex レビュー実施・指摘修正済み
- [x] 既存モジュールのパターンに準拠（file naming, layer structure, SDK usage）
- [x] 既存テストが壊れていないこと

---

## Dependencies & Prerequisites

- PostgreSQL (docker compose up -d)
- 既存 SDK ビルド済み (`packages/sdk`)
- Node.js 20+

## Risk Analysis & Mitigation

| リスク | 影響 | 対策 |
|--------|------|------|
| 部分ユニーク制約が Drizzle ORM で直接サポートされない | スキーマ定義でエラー | `sql` ヘルパーで RAW SQL 制約を追加、またはマイグレーション SQL で対応 |
| 6エンティティのルート定義が1ファイルに巨大化 | 可読性低下 | routes.ts を entity 別にサブファイル分割する選択肢を留保（初期は1ファイル） |
| 自動採番の同時実行競合 | UNIQUE 違反 | リトライロジック（最大3回）実装 |

## File Changes Summary

**New files (30+)**:
- `packages/modules/document-pipeline/` 配下の全ファイル

**Modified files (2)**:
- `packages/core/src/accounting.config.ts` — modules 配列に追加
- `package.json`（ルート）— test:modules スクリプトに workspace 追加

## References

### Internal References
- 要件定義: `docs/03_requirements/07_document-pipeline-requirements.md`
- モジュールテンプレート: `packages/modules/quotes/src/`（最もクリーンな参照）
- 複雑モジュール参照: `packages/modules/banking/src/`
- SDK型定義: `packages/sdk/src/types.ts`
- モジュールローダー: `packages/core/src/module-support/loader.ts`
