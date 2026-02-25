# Phase 1 MVP 開発計画書

**バージョン**: 0.2.1
**最終更新**: 2026-02-08
**ステータス**: レビュー中

---

## 0. 概要

Phase 1 MVP は「会計カーネル（バックエンド）」と「Web UI（フロントエンド）」の2パッケージで構成される。

**実装順序の原則**:
1. バックエンドを先行（UIはAPIに依存するため）
2. バックエンド内はDB→リポジトリ→サービス→ミドルウェア→APIルートの順
3. フロントエンドはAPIルート（Step 6）完了後に並行開発開始
4. テストは各ステップで同時に書く（TDD方式）

**技術スタック（確定）**:
| レイヤー | 技術 |
|---------|------|
| ランタイム | Node.js (ESM) |
| 言語 | TypeScript (strict: true) |
| APIフレームワーク | Hono |
| ORM | Drizzle ORM |
| バリデーション | Zod |
| DB | PostgreSQL 16 |
| オブジェクトストレージ | MinIO (S3互換) |
| フロントエンド | React + Vite |
| UIライブラリ | Mantine v7 |
| テスト | Vitest, Testing Library, Playwright |
| コンテナ | Docker Compose |

**MVPスコープ外（明示）**:
- Webhook / イベントサブスクリプション（Phase 2: FR-EVT-01〜02）
- OAuth 2.0 / OIDC（Phase 3）
- バッチ処理 BAT-01〜03（MVP後に追加、初回リリースには含めない）

---

## 1. 事前準備（Step 0）

### 1.1 プロジェクト初期化

| # | タスク | ファイル | 完了条件 |
|---|--------|---------|---------|
| 0-1 | ルートpackage.json作成（npm workspaces） | `package.json` | `packages/core`, `packages/web` を workspaces に設定 |
| 0-2 | 共通tsconfig作成 | `tsconfig.base.json` | strict: true, ESM対応 |
| 0-3 | packages/core 初期化 | `packages/core/package.json`, `tsconfig.json` | Hono, Drizzle, Zod, Vitest, bcrypt, jose 等の依存追加 |
| 0-4 | packages/web 初期化 | `packages/web/package.json`, `tsconfig.json` | React, Vite, Mantine v7, React Router, TanStack Query 等の依存追加 |
| 0-5 | .env.example 更新 + 環境変数バリデーション | `.env.example`, `packages/core/src/config/env.ts` | DB, MinIO, JWT, AI の全環境変数定義 + Zodによるバリデーション |
| 0-6 | docker-compose.yml 作成 | `docker-compose.yml` | PostgreSQL 16 + MinIO コンテナ定義 |
| 0-7 | .gitignore 作成 | `.gitignore` | node_modules, dist, .env, *.log 等 |
| 0-8 | ESLint + Prettier設定 | `.eslintrc.cjs`, `.prettierrc` | TypeScript推奨ルール + Prettier統合 |
| 0-9 | GitHub Actions CI設定 | `.github/workflows/ci.yml` | lint → typecheck → test → build のパイプライン |

---

## 2. バックエンド実装（Step 1〜7）

### Step 1: DBスキーマ＋マイグレーション

**対応設計書**: 02_database-design.md §2, §3, §4

| # | タスク | ファイル | 対応テーブル |
|---|--------|---------|------------|
| 1-1 | Drizzle設定 | `src/db/index.ts`, `drizzle.config.ts` | DB接続・クライアント初期化 |
| 1-2 | accountsスキーマ | `src/db/schema/accounts.ts` | accounts (§2.1) — インデックス: UQ(account_code), IDX(parent_account_id), IDX(account_type, is_active) |
| 1-3 | journals + journal_linesスキーマ | `src/db/schema/journals.ts` | journals (§2.2), journal_lines (§2.3) — インデックス: IDX(journal_date, status), IDX(fiscal_period), IDX(source_type), IDX(account_id), IDX(journal_id) |
| 1-4 | tax_classesスキーマ | `src/db/schema/tax-classes.ts` | tax_classes (§2.4) — UQ(tax_code) |
| 1-5 | currencies + currency_ratesスキーマ | `src/db/schema/currencies.ts` | currencies, currency_rates (§2.5) — UQ(currency_code), UQ(base,target,rate_date) |
| 1-6 | documentsスキーマ | `src/db/schema/documents.ts` | documents (§2.6) — IDX(status), IDX(uploaded_by) |
| 1-7 | ai_annotationsスキーマ | `src/db/schema/ai-annotations.ts` | ai_annotations (§2.7) — IDX(target_table, target_id) |
| 1-8 | users + api_keysスキーマ | `src/db/schema/users.ts` | users (§2.8), api_keys (§2.9) — UQ(username), UQ(email), IDX(key_hash) |
| 1-9 | audit_logsスキーマ | `src/db/schema/audit-logs.ts` | audit_logs (§2.10) — IDX(user_id, created_at), IDX(target_table, target_id) |
| 1-10 | tags + entity_tagsスキーマ | `src/db/schema/tags.ts` | tags, entity_tags (§2.11, §2.12) — UQ(tag_name), UQ(entity_table, entity_id, tag_id) |
| 1-11 | pluginsスキーマ | `src/db/schema/plugins.ts` | plugins (§2.13) — UQ(name) |
| 1-12 | refresh_tokensスキーマ | `src/db/schema/refresh-tokens.ts` | refresh_tokens (§2.14) — IDX(user_id), IDX(expires_at) |
| 1-13 | スキーマ統合エクスポート | `src/db/schema/index.ts` | 全テーブル・リレーションを再エクスポート |
| 1-14 | マイグレーション生成・適用 | `src/db/migrations/` | `drizzle-kit generate` + `drizzle-kit push` |
| 1-15 | シードデータ | `src/db/seed.ts` | 勘定科目(日本標準)、通貨(JPY,USD,EUR)、税区分(7件)、初期adminユーザー（bcryptハッシュ化パスワード） |
| 1-16 | AIビュー定義 | `src/db/views.ts` | v_flat_transactions, v_ai_safe_transactions, v_account_balances, v_trial_balance (§3) |
| 1-17 | トリガー定義 | `src/db/triggers.ts` | updated_at自動更新、貸借一致チェック、無効科目防止 (§4) |

**テスト**: DB接続・マイグレーション・シード実行の統合テスト（testcontainers使用）

### Step 2: 型定義＋バリデーション

**対応設計書**: 03 §1, 05 全テーブル

| # | タスク | ファイル | 内容 |
|---|--------|---------|------|
| 2-1 | ドメイン型定義 | `src/types/domain.ts` | Account, Journal, JournalLine, TaxClass, Currency, Document, User, AiAnnotation, Tag, Plugin 等のドメインモデル |
| 2-2 | API型定義 | `src/types/api.ts` | リクエスト/レスポンスのエンベロープ型（ok/data/error/meta）、ページネーション型、エラーコード型（03 §1.4） |
| 2-3 | プラグイン型定義 | `src/types/plugin.ts` | AccountingPlugin, PluginManifest, PluginContext |
| 2-4 | 仕訳バリデーション | `src/validators/journal.schema.ts` | V-JRN-01〜13 (03 §15.1) |
| 2-5 | 科目バリデーション | `src/validators/account.schema.ts` | V-ACCT-01〜04 (03 §15.2) |
| 2-6 | レポートバリデーション | `src/validators/report.schema.ts` | V-RPT-01〜03 (03 §15.3) |
| 2-7 | 税区分バリデーション | `src/validators/tax-class.schema.ts` | tax_code必須・ユニーク、rate範囲、tax_type/calc_method/rounding列挙値 |
| 2-8 | 認証バリデーション | `src/validators/auth.schema.ts` | ログインリクエスト、ユーザー作成リクエスト、API Key作成リクエスト |
| 2-9 | 共通バリデーション | `src/validators/common.schema.ts` | ページネーション、UUID、日付、金額（文字列NUMERIC）等 |

**テスト**: バリデーションの正常系・異常系ユニットテスト

### Step 3: リポジトリ層

**対応設計書**: 05 全テーブル

| # | タスク | ファイル | 操作 |
|---|--------|---------|------|
| 3-1 | 科目リポジトリ | `src/repositories/account.repo.ts` | CRUD + deactivate/activate, 階層取得, 使用状況チェック |
| 3-2 | 仕訳リポジトリ | `src/repositories/journal.repo.ts` | CRUD + confirm + bulkConfirm + reverse + delete, フィルタ検索, 行の全置換 |
| 3-3 | レポートリポジトリ | `src/repositories/report.repo.ts` | 試算表・PL・BS・元帳・残高照会のクエリ |
| 3-4 | ユーザーリポジトリ | `src/repositories/user.repo.ts` | CRUD + API Key管理 + refresh token管理 |
| 3-5 | ドキュメントリポジトリ | `src/repositories/document.repo.ts` | CRUD + フィルタ検索（status, file_type, source, date_from, date_to） |
| 3-6 | プラグインリポジトリ | `src/repositories/plugin.repo.ts` | CRUD + activate/deactivate |
| 3-7 | 監査ログリポジトリ | `src/repositories/audit-log.repo.ts` | INSERT + フィルタ検索（user_id, action, target_table, target_id, date_from, date_to） |
| 3-8 | タグリポジトリ | `src/repositories/tag.repo.ts` | CRUD + attach/detach（entity_tags）+ エンティティ別タグ取得 |
| 3-9 | マスタリポジトリ | `src/repositories/master.repo.ts` | 税区分CRUD、通貨一覧、為替レートCRUD |
| 3-10 | AIリポジトリ | `src/repositories/ai.repo.ts` | ai_annotations CRUD, ビュー参照 |

**テスト**: 各リポジトリの統合テスト（テストDB使用）

### Step 4: サービス層

**対応設計書**: 03 全FR

| # | タスク | ファイル | 主要ロジック |
|---|--------|---------|------------|
| 4-1 | 仕訳サービス | `src/services/journal.service.ts` | 貸借一致チェック、状態遷移(draft→confirmed→reversed)、期間締めチェック、逆仕訳生成、一括確定 |
| 4-2 | 科目サービス | `src/services/account.service.ts` | 科目コード重複チェック、無効化/有効化（仕訳参照チェック）、階層バリデーション |
| 4-3 | レポートサービス | `src/services/report.service.ts` | 試算表・PL・BS・元帳・残高照会の集計ロジック、期間集計（fiscal_periodsは仕訳データから自動導出） |
| 4-4 | 認証サービス | `src/services/auth.service.ts` | ログイン（email+password→JWT）、JWT生成/検証(RS256/jose)、API Key生成/検証(bcrypt)、リフレッシュトークン管理（発行・更新・失効）、パスワード変更（旧パスワード検証→新パスワードbcryptハッシュ→監査ログ記録）、初回ログイン時パスワード変更強制チェック |
| 4-5 | AIサービス | `src/services/ai.service.ts` | AI仕訳提案(AIプロバイダ呼出)、科目辞書生成、LLMビュー最適化、AI判断ログ記録 |
| 4-6 | ドキュメントサービス | `src/services/document.service.ts` | MinIOアップロード/ダウンロード、メタデータ管理、証憑一覧フィルタ |
| 4-7 | プラグインサービス | `src/services/plugin.service.ts` | プラグイン登録/有効化/無効化/アンインストール |
| 4-8 | 監査ログサービス | `src/services/audit.service.ts` | 操作ログ記録 |

**テスト**: サービス層のユニットテスト（リポジトリをモック）

### Step 5: ミドルウェア

**対応設計書**: 03 §1, 04 §3

| # | タスク | ファイル | 機能 |
|---|--------|---------|------|
| 5-1 | 認証ミドルウェア | `src/api/middleware/auth.ts` | Bearer Token解析 → JWT or API Keyを判定 → ユーザー情報をコンテキストに注入 |
| 5-2 | RBACミドルウェア | `src/api/middleware/rbac.ts` | ロール別エンドポイント許可/拒否 (FR-USR-04 マトリクス準拠) |
| 5-3 | バリデーションミドルウェア | `src/api/middleware/validate.ts` | Zodスキーマによるリクエストボディ・クエリパラメータ検証 |
| 5-4 | エラーハンドリング | `src/api/middleware/error.ts` | 統一エラーレスポンス (03 §1.4 共通エラーコード: VALIDATION_ERROR, JOURNAL_IMBALANCED, PERIOD_CLOSED, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT, ALREADY_CONFIRMED, ALREADY_REVERSED, INACTIVE_ACCOUNT, RATE_LIMITED, INTERNAL_ERROR) |
| 5-5 | 監査ログミドルウェア | `src/api/middleware/audit.ts` | 書き込み操作の自動ログ記録 |
| 5-6 | レート制限 | `src/api/middleware/rate-limit.ts` | 100 req/min per user (04 §3.1) |

**テスト**: ミドルウェア単体テスト + **認可テスト**（全ロール×全エンドポイントのRBACマトリクス検証）

### Step 6: APIルート

**対応設計書**: 03 全FR

| # | タスク | ファイル | エンドポイント数 | 対応FR |
|---|--------|---------|:--------------:|--------|
| 6-1 | 認証ルート | `src/api/routes/auth.ts` | 4 | POST /auth/login, POST /auth/refresh, POST /auth/logout, POST /auth/change-password |
| 6-2 | 仕訳ルート | `src/api/routes/journals.ts` | 8 | FR-JRN-01〜08 |
| 6-3 | 科目ルート | `src/api/routes/accounts.ts` | 5 | FR-ACCT-01〜05 |
| 6-4 | レポートルート | `src/api/routes/reports.ts` | 5 | FR-RPT-01〜05 |
| 6-5 | AIルート | `src/api/routes/ai.ts` | 5 | FR-AI-01〜04, FR-AI-03.1 |
| 6-6 | ユーザールート | `src/api/routes/users.ts` | 5 | FR-USR-01（CRUD） |
| 6-7 | API Keyルート | `src/api/routes/api-keys.ts` | 3 | FR-USR-02 |
| 6-8 | 監査ログルート | `src/api/routes/audit-logs.ts` | 1 | FR-USR-03 |
| 6-9 | RBACルート | `src/api/routes/rbac.ts` | 1 | FR-USR-04（GET /rbac/permissions） |
| 6-10 | プラグインルート | `src/api/routes/plugins.ts` | 5 | FR-PLG-01〜05 |
| 6-11 | ドキュメントルート | `src/api/routes/documents.ts` | 3 | FR-DOC-01〜03 |
| 6-12 | 税区分ルート | `src/api/routes/tax-classes.ts` | 4 | FR-TAX-01〜02（GET一覧, POST作成, PUT更新, GET詳細） |
| 6-13 | 通貨ルート | `src/api/routes/currencies.ts` | 4 | FR-CUR-01〜03（GET通貨一覧, GET為替レート, POST為替レート登録, GET為替レート詳細） |
| 6-14 | タグルート | `src/api/routes/tags.ts` | 4 | FR-TAG-01（CRUD） |
| 6-15 | エンティティタグルート | `src/api/routes/entity-tags.ts` | 3 | FR-TAG-02（POST付与, DELETE解除, GET取得） |
| 6-16 | 期間ルート | `src/api/routes/fiscal-periods.ts` | 1 | FR-PRD-01（GET /fiscal-periods） |
| 6-17 | ヘルスチェック | `src/api/routes/health.ts` | 1 | FR-SYS-01 |
| 6-18 | システム情報ルート | `src/api/routes/system.ts` | 1 | FR-SYS-02（GET /system/info, admin only） |
| 6-19 | APIエントリポイント | `src/index.ts` | - | 全ルート統合、ミドルウェアチェーン |

**合計**: 63エンドポイント

**テスト**: 全APIエンドポイントの統合テスト（HTTPリクエスト→レスポンス検証）+ 認可テスト

### Step 7: Docker＋仕上げ

| # | タスク | ファイル |
|---|--------|---------|
| 7-1 | Dockerfile (core) | `packages/core/Dockerfile` |
| 7-2 | docker-compose.yml完成 | `docker-compose.yml` |
| 7-3 | npm scripts整備 | `packages/core/package.json` — dev, build, start, test, test:coverage, lint, typecheck, db:migrate, db:seed, db:push |
| 7-4 | 初期admin作成CLIスクリプト | `packages/core/scripts/create-admin.ts` — 環境変数 or 対話式でemail/passwordを受け取り、bcryptハッシュ化してDBに登録。初回ログイン時パスワード変更フラグ (`must_change_password`) を設定 |
| 7-5 | パスワードリセットCLIスクリプト | `packages/core/scripts/reset-password.ts` — admin権限ユーザーがCLI経由で対象ユーザーのパスワードをリセット。監査ログに `action='password_reset'` を記録 |
| 7-6 | 全体テスト実行＋修正 | - |

---

## 3. フロントエンド実装（Step 8〜10）

### Step 8: プロジェクト初期化＋共通基盤

| # | タスク | ファイル | 詳細 |
|---|--------|---------|------|
| 8-1 | Vite + React + TypeScript 初期化 | `packages/web/` | `npm create vite@latest` ベース |
| 8-2 | Mantine v7 導入 | `package.json`, `src/main.tsx` | MantineProvider, テーマ設定, 日本語ロケール |
| 8-3 | APIクライアント手動作成 | `src/lib/api-client.ts` | fetch wrapper + エンベロープ型（03 §1.3）+ エラーハンドリング + TanStack Query統合 |
| 8-4 | 認証コンテキスト（JWT管理） | `src/lib/auth.ts`, `src/hooks/useAuth.ts` | JWT保存（メモリ + リフレッシュトークンhttpOnly cookie）、自動更新 |
| 8-5 | ルーティング | `src/app/router.tsx` | React Router v7, 認証ガード, ロール別ルートガード |
| 8-6 | レイアウト（サイドバー + ヘッダー） | `src/components/layout/` | Mantine AppShell, ナビゲーション, ユーザーメニュー |

### Step 9: 画面実装

| # | タスク | ファイル | 画面 |
|---|--------|---------|------|
| 9-1 | ログイン画面 | `src/app/login/` | email + password → POST /auth/login → JWT取得 |
| 9-2 | ダッシュボード | `src/app/dashboard/` | 残高サマリ(GET /balances)、直近仕訳(GET /journals?per_page=10)、月次グラフ |
| 9-3 | 仕訳一覧 | `src/app/journals/` | Mantine DataTable, フィルタ（status/period/source_type/search）, ページネーション |
| 9-4 | 仕訳入力フォーム | `src/app/journals/new/` | 借方/貸方行の動的追加・削除、科目コンボボックス検索、税区分選択、貸借合計の即時表示 |
| 9-5 | 仕訳詳細 | `src/app/journals/[id]/` | 仕訳行一覧、状態遷移ボタン（確定・取消・削除）、紐付き証憑表示 |
| 9-6 | 勘定科目一覧 | `src/app/accounts/` | Mantine Tree, CRUD操作、有効/無効トグル |
| 9-7 | 試算表 | `src/app/reports/trial-balance/` | テーブル表示、期間/日付フィルタ、残高ゼロ表示切替、借方/貸方合計の一致表示 |
| 9-8 | 損益計算書 | `src/app/reports/profit-loss/` | 勘定式/報告式表示、セクション折りたたみ |
| 9-9 | 貸借対照表 | `src/app/reports/balance-sheet/` | 勘定式表示、資産/負債/純資産セクション |
| 9-10 | ユーザー管理（admin） | `src/app/admin/users/` | ユーザーCRUD、ロール変更（admin/editor/viewer/ai_agent）、API Key管理 |

### Step 10: テスト＋仕上げ

| # | タスク | 詳細 |
|---|--------|------|
| 10-1 | コンポーネントテスト | Vitest + Testing Library — 仕訳入力フォーム、科目コンボボックス、レポートテーブル |
| 10-2 | E2Eテスト | Playwright — ログイン→仕訳入力→確定→試算表確認 のクリティカルパス |
| 10-3 | Dockerfile (web) | `packages/web/Dockerfile` — マルチステージビルド (build → nginx) |
| 10-4 | docker-compose.yml にweb追加 | nginx リバースプロキシ + API proxy設定 |

---

## 4. 依存関係図

```
Step 0 (事前準備)
  │
  ├──▶ Step 1 (DBスキーマ+インデックス+制約)
  │       │
  │       ├──▶ Step 2 (型定義・バリデーション)
  │       │       │
  │       │       ├──▶ Step 3 (リポジトリ層)
  │       │       │       │
  │       │       │       ├──▶ Step 4 (サービス層)
  │       │       │       │       │
  │       │       │       │       ├──▶ Step 5 (ミドルウェア)
  │       │       │       │       │       │
  │       │       │       │       │       └──▶ Step 6 (APIルート)
  │       │       │       │       │               │
  │       │       │       │       │               ├──▶ Step 7 (Docker+仕上げ)
  │       │       │       │       │               │
  │       │       │       │       │               └──▶ Step 8 (フロントエンド初期化) ★並列開始点
  │       │       │       │       │                       │
  │       │       │       │       │                       ├──▶ Step 9 (画面実装)
  │       │       │       │       │                       │       │
  │       │       │       │       │                       │       └──▶ Step 10 (テスト+仕上げ)
```

**並列実行ポイント**: Step 6（APIルート）完了後、Step 7（Docker+仕上げ）と Step 8〜10（フロントエンド）を並列実行可能。フロントエンドはAPIが安定している前提で開発するため、APIルート完成を待って並列開始する。

---

## 5. テスト戦略

| テスト種別 | ツール | 対象 | 目標カバレッジ |
|-----------|--------|------|:------------:|
| ユニットテスト | Vitest | サービス層、バリデーション、型ガード | 80%+ |
| 統合テスト | Vitest + supertest | APIエンドポイント（HTTP→DB→レスポンス） | 全エンドポイント |
| DBテスト | Vitest + testcontainers | マイグレーション、シード、トリガー、ビュー | 全テーブル |
| **認可テスト** | Vitest + supertest | **全ロール(admin/editor/viewer/ai_agent) × 全エンドポイントのRBACマトリクス検証** | **FR-USR-04完全準拠** |
| **セキュリティテスト** | Vitest | **JWT有効期限切れ、不正トークン、API Key無効化後のアクセス拒否、CORS、ヘッダー検証** | **主要攻撃パターン** |
| コンポーネントテスト | Vitest + Testing Library | React コンポーネント | 主要画面 |
| E2Eテスト | Playwright | ログイン→仕訳→レポート | クリティカルパス |

---

## 6. 品質基準

| 項目 | 基準 |
|------|------|
| TypeScript | strict: true, no any |
| Lint | ESLint (推奨ルール) + Prettier |
| CI | GitHub Actions: lint → typecheck → test → build が全てgreen |
| テスト | 全テスト合格、カバレッジ 80%+ |
| API | 全エンドポイントが設計書（03）と一致。FR一覧: FR-ACCT-01〜05, FR-JRN-01〜08, FR-TAX-01〜02, FR-CUR-01〜03, FR-DOC-01〜03, FR-RPT-01〜05, FR-USR-01〜04, FR-AI-01〜04+03.1, FR-PLG-01〜05, FR-TAG-01〜02, FR-PRD-01, FR-SYS-01〜02 |
| DB | 全テーブル(15)+全ビュー(4)+全トリガー(3)が設計書（05）と一致 |
| セキュリティ | JWT RS256, bcryptパスワード, API Key bcryptハッシュ, RBAC全マトリクス適用, CORS設定, レート制限, OWASP Top 10 対応 |
| パフォーマンス | 04 §1.1 のレスポンスタイム目標を満たす |
| 環境変数 | 起動時にZodで全環境変数をバリデーション。不足・不正値で即座に起動失敗 |

---

## 7. 運用設計（セキュリティ・アカウント管理）

### 7.1 初期admin作成

| 項目 | 内容 |
|------|------|
| 手段 | CLIスクリプト (`scripts/create-admin.ts`) または シードデータ (`db/seed.ts`) |
| 入力 | email, password（環境変数 `ADMIN_EMAIL`, `ADMIN_PASSWORD` または対話式入力） |
| パスワード保存 | bcrypt (cost factor 12) |
| 初回ログイン | `must_change_password=true` フラグを設定。ログイン後にパスワード変更を強制（POST /auth/change-password） |
| 監査ログ | `action='user_created', target_table='users'` を記録 |
| RBAC | admin ロール固定。CLI実行時はDB直接アクセスのため認証不要 |

### 7.2 パスワード変更

| 項目 | 内容 |
|------|------|
| API | `POST /auth/change-password` — 認証済みユーザーが自身のパスワードを変更 |
| リクエスト | `{ "current_password": "...", "new_password": "..." }` |
| バリデーション | 旧パスワードのbcrypt検証、新パスワードの最小長(8文字)・旧パスワードとの不一致チェック |
| 処理 | bcryptハッシュ化 → users.password_hash更新 → `must_change_password=false` → 既存リフレッシュトークン全失効 |
| 監査ログ | `action='password_changed'` を記録 |

### 7.3 パスワードリセット（運用者向け）

| 項目 | 内容 |
|------|------|
| 手段 | CLIスクリプト (`scripts/reset-password.ts`) — サーバー管理者がDB直接アクセスで実行 |
| 入力 | 対象ユーザーemail, 新一時パスワード |
| 処理 | bcryptハッシュ化 → users.password_hash更新 → `must_change_password=true` → 既存リフレッシュトークン全失効 |
| 監査ログ | `action='password_reset', target_table='users', target_id=対象user_id` を記録 |
| 通知 | MVPでは手動通知。Phase 2でメール通知を検討 |
| セキュリティ | リセット後は初回ログイン時にパスワード変更を強制 |

> **注**: MVPではメール送信機能を持たないため、パスワードリセットはCLI経由の運用者操作に限定する。セルフサービスのパスワードリセット（メールトークン方式）はPhase 2で検討。

---

## 8. FR要件トレーサビリティ

| 設計書FR ID | 開発計画タスク | 備考 |
|------------|-------------|------|
| FR-ACCT-01〜05 | 6-3 | 勘定科目CRUD+無効化/有効化 |
| FR-JRN-01〜08 | 6-2 | 仕訳CRUD+確定+一括確定+逆仕訳+論理削除 |
| FR-TAX-01 | 6-12 | 税区分一覧 |
| FR-TAX-02 | 6-12 | 税区分作成・更新 |
| FR-CUR-01 | 6-13 | 通貨一覧 |
| FR-CUR-02 | 6-13 | 為替レート照会 |
| FR-CUR-03 | 6-13 | 為替レート登録 |
| FR-DOC-01 | 6-11 | 証憑アップロード |
| FR-DOC-02 | 6-11 | 証憑詳細取得 |
| FR-DOC-03 | 6-11 | 証憑一覧 |
| FR-RPT-01〜05 | 6-4 | 試算表/PL/BS/元帳/残高照会 |
| FR-USR-01 | 6-6 | ユーザーCRUD |
| FR-USR-02 | 6-7 | API Key管理 |
| FR-USR-03 | 6-8 | 監査ログ照会 |
| FR-USR-04 | 6-9 | RBACパーミッションマトリクス |
| FR-AI-01〜04, 03.1 | 6-5 | AI仕訳提案/辞書/フラットビュー/LLM最適化/判断ログ |
| FR-PLG-01〜05 | 6-10 | プラグイン管理CRUD |
| FR-TAG-01 | 6-14 | タグCRUD |
| FR-TAG-02 | 6-15 | エンティティタグ付与/解除 |
| FR-PRD-01 | 6-16 | 会計期間一覧（仕訳データ自動集計） |
| FR-SYS-01 | 6-17 | ヘルスチェック |
| FR-SYS-02 | 6-18 | システム情報 |

---

## 変更履歴

| バージョン | 日付 | 変更内容 |
|-----------|------|----------|
| 0.1.0 | 2026-02-08 | 初回作成 |
| 0.2.0 | 2026-02-08 | Codex CLIレビュー1st反映: (1) FR漏れ修正 — FR-TAX-02, FR-CUR-03, FR-DOC-03, FR-TAG-02, FR-USR-04, FR-SYS-02追加 (2) 認証API追加 — POST /auth/login, refresh, logout (3) 並列開始点をStep 6完了後に修正 (4) インデックス/制約をStep 1タスクに明記 (5) 技術スタック確定 — Vite+Mantine v7に決定 (6) 環境変数Zodバリデーション追加 (7) CI/CD(GitHub Actions)追加 (8) セキュリティ・認可テスト追加 (9) 初期admin作成CLIスクリプト追加 (10) FRトレーサビリティ表追加 (11) MVPスコープ外の明記 (12) APIクライアント手動作成に確定 (13) FR-PRD-01のID一致確認 |
| 0.2.1 | 2026-02-08 | Codex CLIレビュー2nd反映: (1) パスワード変更API追加(POST /auth/change-password) (2) パスワードリセットCLIスクリプト追加 (3) 運用設計セクション追加（初期admin作成手順・パスワード変更・パスワードリセット・must_change_passwordフラグ・監査ログ・RBACポリシー） |
