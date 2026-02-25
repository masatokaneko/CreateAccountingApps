# API リファレンス

> 全エンドポイント早見表

> 各エンドポイントの詳細仕様（リクエスト/レスポンス）は [機能要件](../03_requirements/04_functional-requirements.md) を参照。

## 認証

- JWT (RS256): `Authorization: Bearer <token>`
- API Key: `X-API-Key: ak_...`

## レスポンス形式

成功: `{ "ok": true, "data": ..., "meta": { "request_id": "..." } }`
エラー: `{ "ok": false, "error": { "code": "...", "message": "..." }, "request_id": "..." }`

---

## エンドポイント一覧

### 勘定科目 API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| GET | `/api/v1/accounts` | 勘定科目一覧取得 | 必須 | admin, editor, viewer, ai_agent | FR-ACCT-01 |
| POST | `/api/v1/accounts` | 勘定科目作成 | 必須 | admin | FR-ACCT-02 |
| PATCH | `/api/v1/accounts/:id` | 勘定科目更新 | 必須 | admin | FR-ACCT-03 |
| POST | `/api/v1/accounts/:id/deactivate` | 勘定科目無効化 | 必須 | admin | FR-ACCT-04 |
| POST | `/api/v1/accounts/:id/activate` | 勘定科目有効化 | 必須 | admin | FR-ACCT-05 |

### 仕訳 API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| POST | `/api/v1/journals` | 仕訳登録 | 必須 | admin, editor, ai_agent(draft) | FR-JRN-01 |
| GET | `/api/v1/journals` | 仕訳一覧取得 | 必須 | admin, editor, viewer, ai_agent | FR-JRN-02 |
| GET | `/api/v1/journals/:id` | 仕訳詳細取得 | 必須 | admin, editor, viewer, ai_agent | FR-JRN-03 |
| PUT | `/api/v1/journals/:id` | 仕訳更新 | 必須 | admin, editor | FR-JRN-04 |
| POST | `/api/v1/journals/:id/confirm` | 仕訳確定 | 必須 | admin, editor | FR-JRN-05 |
| POST | `/api/v1/journals/bulk-confirm` | 仕訳一括確定 | 必須 | admin, editor | FR-JRN-06 |
| POST | `/api/v1/journals/:id/reverse` | 逆仕訳（取消） | 必須 | admin | FR-JRN-07 |
| DELETE | `/api/v1/journals/:id` | 仕訳削除（論理削除） | 必須 | admin, editor | FR-JRN-08 |

### 税区分 API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| GET | `/api/v1/tax-classes` | 税区分一覧取得 | 必須 | all | FR-TAX-01 |
| POST | `/api/v1/tax-classes` | 税区分作成 | 必須 | admin | FR-TAX-02 |
| PUT | `/api/v1/tax-classes/:id` | 税区分更新 | 必須 | admin | FR-TAX-02 |

### 通貨・為替 API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| GET | `/api/v1/currencies` | 通貨一覧 | 必須 | all | FR-CUR-01 |
| GET | `/api/v1/currency-rates` | 為替レート照会 | 必須 | all | FR-CUR-02 |
| POST | `/api/v1/currency-rates` | 為替レート登録 | 必須 | admin | FR-CUR-03 |

### 証憑 API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| POST | `/api/v1/documents` | 証憑アップロード | 必須 | admin, editor, ai_agent | FR-DOC-01 |
| GET | `/api/v1/documents/:id` | 証憑詳細取得 | 必須 | all | FR-DOC-02 |
| GET | `/api/v1/documents` | 証憑一覧 | 必須 | all | FR-DOC-03 |

### レポート API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| GET | `/api/v1/reports/trial-balance` | 試算表取得 | 必須 | all | FR-RPT-01 |
| GET | `/api/v1/reports/profit-loss` | 損益計算書（PL） | 必須 | all | FR-RPT-02 |
| GET | `/api/v1/reports/balance-sheet` | 貸借対照表（BS） | 必須 | all | FR-RPT-03 |
| GET | `/api/v1/reports/general-ledger` | 総勘定元帳 | 必須 | all | FR-RPT-04 |
| GET | `/api/v1/balances` | 残高照会 | 必須 | all | FR-RPT-05 |
| GET | `/api/v1/reports/monthly-trend` | 月次推移表 [P2] | 必須 | all | FR-RPT-06 |
| GET | `/api/v1/reports/cash-flow` | キャッシュフロー計算書 [P2] | 必須 | all | FR-RPT-07 |
| GET | `/api/v1/reports/tax-summary` | 税区分別集計 [P2] | 必須 | all | FR-RPT-08 |

### ユーザー・認証 API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| POST | `/api/v1/users` | ユーザー作成 | 必須 | admin | FR-USR-01 |
| GET | `/api/v1/users` | ユーザー一覧 | 必須 | admin | FR-USR-01 |
| GET | `/api/v1/users/:id` | ユーザー詳細 | 必須 | all | FR-USR-01 |
| PUT | `/api/v1/users/:id` | ユーザー更新 | 必須 | admin | FR-USR-01 |
| DELETE | `/api/v1/users/:id` | ユーザー無効化 | 必須 | admin | FR-USR-01 |
| POST | `/api/v1/auth/api-keys` | API Key 発行 | 必須 | admin | FR-USR-02 |
| GET | `/api/v1/auth/api-keys` | API Key 一覧 | 必須 | admin | FR-USR-02 |
| DELETE | `/api/v1/auth/api-keys/:id` | API Key 無効化 | 必須 | admin | FR-USR-02 |
| GET | `/api/v1/audit-logs` | 監査ログ照会 | 必須 | admin | FR-USR-03 |
| GET | `/api/v1/rbac/permissions` | RBACパーミッションマトリクス | 必須 | all | FR-USR-04 |

### AI 関連 API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| POST | `/api/v1/ai/suggest-journal` | 仕訳提案 | 必須 | admin, editor, ai_agent | FR-AI-01 |
| GET | `/api/v1/ai/account-dictionary` | AI用科目辞書 | 必須 | all | FR-AI-02 |
| GET | `/api/v1/ai/flat-transactions` | AI用フラットビュー | 必須 | all | FR-AI-03 |
| GET | `/api/v1/ai/llm-view` | LLMコンテキスト最適化ビュー | 必須 | all | FR-AI-03.1 |
| GET | `/api/v1/ai/annotations` | AI判断ログ照会 | 必須 | all | FR-AI-04 |
| POST | `/api/v1/ai/query` | 自然言語クエリ [P2] | 必須 | all | FR-AI-05 |
| POST | `/api/v1/ai/anomaly-scan` | 異常検知スキャン [P2] | 必須 | all | FR-AI-06 |

### プラグイン管理 API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| POST | `/api/v1/plugins` | プラグイン登録 | 必須 | admin | FR-PLG-01 |
| GET | `/api/v1/plugins` | プラグイン一覧取得 | 必須 | all | FR-PLG-02 |
| POST | `/api/v1/plugins/:plugin_id/activate` | プラグイン有効化 | 必須 | admin | FR-PLG-03 |
| POST | `/api/v1/plugins/:plugin_id/deactivate` | プラグイン無効化 | 必須 | admin | FR-PLG-04 |
| DELETE | `/api/v1/plugins/:plugin_id` | プラグインアンインストール | 必須 | admin | FR-PLG-05 |

### タグ API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| POST | `/api/v1/tags` | タグ作成 | 必須 | admin, editor | FR-TAG-01 |
| GET | `/api/v1/tags` | タグ一覧 | 必須 | all | FR-TAG-01 |
| PUT | `/api/v1/tags/:id` | タグ更新 | 必須 | admin, editor | FR-TAG-01 |
| DELETE | `/api/v1/tags/:id` | タグ削除 | 必須 | admin, editor | FR-TAG-01 |
| POST | `/api/v1/entity-tags` | エンティティへのタグ付与 | 必須 | admin, editor | FR-TAG-02 |
| DELETE | `/api/v1/entity-tags/:id` | タグ解除 | 必須 | admin, editor | FR-TAG-02 |
| GET | `/api/v1/entity-tags` | エンティティのタグ取得 | 必須 | all | FR-TAG-02 |

### 会計期間 API

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| GET | `/api/v1/fiscal-periods` | 会計期間一覧 [MVP] | 必須 | all | FR-PRD-01 |

### Webhook・イベント API [P2]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| POST | `/api/v1/webhooks` | Webhook登録 [P2] | 必須 | admin | FR-EVT-01 |

### ヘルスチェック・メンテナンス API [MVP]

| メソッド | パス | 説明 | 認証 | ロール | 機能ID |
|---------|------|------|------|--------|--------|
| GET | `/api/v1/health` | ヘルスチェック | 不要 | --- | FR-SYS-01 |
| GET | `/api/v1/system/info` | システム情報 | 必須 | admin | FR-SYS-02 |

### 将来 API（Phase 2〜4）

| メソッド | パス | 説明 | Phase | 機能ID |
|---------|------|------|:-----:|--------|
| POST | `/api/v1/bank-accounts` | 銀行口座登録 | P2 | --- |
| GET | `/api/v1/bank-accounts` | 銀行口座一覧 | P2 | --- |
| GET | `/api/v1/bank-accounts/:id` | 銀行口座詳細 | P2 | --- |
| POST | `/api/v1/bank-accounts/:id/sync` | 明細同期実行 | P2 | --- |
| GET | `/api/v1/bank-accounts/:id/sync-status` | 同期ステータス確認 | P2 | --- |
| GET | `/api/v1/bank-accounts/:id/transactions` | 取込済み明細一覧 | P2 | --- |
| POST | `/api/v1/bank-accounts/:id/transactions/:txn_id/match` | 明細→仕訳マッチング | P2 | --- |
| GET | `/api/v1/bank-accounts/:id/statements` | 銀行明細一覧 | P2 | --- |
| GET | `/api/v1/bank-accounts/:id/reconciliation` | 残高照合 | P2 | --- |
| POST | `/api/v1/invoices` | 請求書作成 | P2 | --- |
| POST | `/api/v1/invoices/:id/match` | 入金消込 | P2 | --- |
| GET | `/api/v1/receivables` | 売掛金一覧 | P2 | --- |
| GET | `/api/v1/receivables/aging` | エージング分析 | P2 | --- |
| POST | `/api/v1/payables` | 買掛金登録 | P2 | --- |
| GET | `/api/v1/payment-schedule` | 支払予定一覧 | P2 | --- |
| POST | `/api/v1/payables/:id/match` | 支払消込 | P2 | --- |
| POST | `/api/v1/companies` | 会社登録 | P3 | --- |
| POST | `/api/v1/consolidation/execute` | 連結処理実行 | P3 | --- |
| GET | `/api/v1/consolidation/intercompany` | IC取引照合 | P3 | --- |
| POST | `/api/v1/dimensions` | 次元マスタ登録 | P3 | --- |
| GET | `/api/v1/reports/segment` | セグメント別損益 | P3 | --- |
| GET | `/api/v1/reports/budget-vs-actual` | 予実比較 | P3 | --- |
