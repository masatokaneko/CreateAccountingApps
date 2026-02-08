# システム要件定義書

> 非機能要件・インフラ構成・セキュリティ・運用要件を定義する。
> **MVPスコープ（Phase 1）と将来スコープ（Phase 2以降）を明確に分離する。**

**バージョン**: 0.2.0
**最終更新**: 2026-02-07
**ステータス**: ドラフト
**関連ドキュメント**:
- [00_system_concept.md](./00_system_concept.md) — システム全体コンセプト
- [01_business_requirements.md](./01_business_requirements.md) — 業務要件定義書
- [03_functional_requirements.md](./03_functional_requirements.md) — 機能要件定義書

---

## 0. 凡例

| 記号 | 意味 |
|------|------|
| **[MVP]** | Phase 1 で対応 |
| **[P2]** | Phase 2 で対応 |
| **[P3]** | Phase 3 で対応 |
| **[P4]** | Phase 4 で対応 |

---

## 1. パフォーマンス要件

### 1.1 API レスポンスタイム [MVP]

| 操作カテゴリ | 目標 | 測定条件 |
|-------------|------|---------|
| 仕訳登録（単一） | ≤ 200ms (p95) | 5行以下の仕訳 |
| 仕訳一覧取得 | ≤ 300ms (p95) | 50件/ページ、インデックス利用 |
| 残高照会 | ≤ 500ms (p95) | 単一期間、全科目 |
| 試算表/PL/BS | ≤ 1000ms (p95) | 単一期間 |
| 総勘定元帳 | ≤ 1000ms (p95) | 単一科目、1ヶ月分 |
| 証憑アップロード | ≤ 2000ms (p95) | 5MB以下のファイル |
| AI仕訳提案 | ≤ 10000ms (p95) | LLM API呼び出し含む |

### 1.2 スループット [MVP]

| メトリクス | 目標値 | 備考 |
|-----------|--------|------|
| 同時APIリクエスト | 50 req/s | 単一プロセス |
| 仕訳登録 | 20 件/s | バルク登録を除く |
| 日次仕訳処理件数 | 〜1,000件 | 中小企業の1日分 |
| 月間仕訳件数 | 〜30,000件 | 単一会社 |

### 1.3 外部サービス要件（LLM・銀行API） ← 競合分析追加

| サービス | レイテンシ目標 (p95) | タイムアウト | フォールバック |
|---------|-----------------|------------|-------------|
| LLM API（OpenAI/Claude） | ≤10秒 | 30秒 | ルールベース分類に切替 |
| 銀行API（Phase 2） | ≤5秒 | 15秒 | 手動CSVインポートに切替 |
| OCRサービス（Phase 2） | ≤15秒 | 60秒 | 手動入力に切替 |

**マルチプロバイダフェイルオーバー**:
- LLMプロバイダは設定で複数指定可能（primary/fallback）
- primary失敗時は自動的にfallbackプロバイダを使用
- 全プロバイダ失敗時はルールベースエンジンにフォールバック

### [P3] 1.4 スケーリング目標

| メトリクス | 目標値 |
|-----------|--------|
| 同時APIリクエスト | 500 req/s |
| 月間仕訳件数 | 〜1,000,000件（全テナント合計） |
| 保持データ期間 | 10年分（アーカイブ含む） |

---

## 2. 可用性要件

### 2.1 MVP [MVP]

| 項目 | 要件 |
|------|------|
| 稼働時間 | ベストエフォート（セルフホスト前提） |
| 計画停止 | メンテナンスウィンドウの制約なし |
| データバックアップ | 日次の PostgreSQL ダンプ（手動 or cron） |
| 復旧方法 | バックアップからのリストア |
| RPO（目標復旧時点） | 24時間（日次バックアップ間隔） |
| RTO（目標復旧時間） | 4時間（手動リストア） |

### [P3] 2.2 クラウド展開時

| 項目 | 要件 |
|------|------|
| 稼働率目標 | 99.9%（月間ダウンタイム ≤ 43分） |
| データバックアップ | マネージドDBの自動バックアップ（15分間隔） |
| RPO | 15分 |
| RTO | 30分 |
| マルチAZ | DB/APIの冗長化 |

---

## 3. セキュリティ要件

### 3.1 認証・認可 [MVP]

| 項目 | 仕様 |
|------|------|
| API認証 | Bearer Token（API Key）方式 |
| API Key 保存 | bcrypt ハッシュ化して保存。生キーは発行時のみ表示 |
| ロールベースアクセス制御 | 4ロール: admin / editor / viewer / ai_agent |
| ロール判定 | 全APIリクエストでミドルウェアがロールチェック |
| レート制限 | 100 req/min（ユーザーごと） |

**ロール別 API 権限マトリクス [MVP]**:

| リソース | admin | editor | viewer | ai_agent |
|---------|:-----:|:------:|:------:|:--------:|
| ユーザー管理 | ○ | - | - | - |
| 科目 作成/更新 | ○ | - | - | - |
| 科目 読取 | ○ | ○ | ○ | ○ |
| 仕訳 作成 | ○ | ○ | - | ○(draft) |
| 仕訳 確定/取消 | ○ | ○ | - | - |
| 仕訳 読取 | ○ | ○ | ○ | ○ |
| 証憑 アップロード | ○ | ○ | - | ○ |
| レポート | ○ | ○ | ○ | ○ |
| AI提案 | ○ | ○ | - | ○ |
| AI判断ログ読取 | ○ | ○ | ○ | ○ |
| 監査ログ読取 | ○ | ○ | ○ | - |
| システム設定 | ○ | - | - | - |

#### 3.1.2 JWT認証導入 [MVP] ← 競合分析追加

> **競合分析**: Puzzle/Digits/freeeも対応。複数ユーザーでのtest/demoに必須。

**仕様**:
- トークン有効期間: 24時間（アクセストークン）、7日（リフレッシュトークン）
- アルゴリズム: RS256（公開鍵/秘密鍵ペア）
- ペイロード: `{ sub: user_id, role: "admin"|"editor"|"viewer"|"ai_agent", iat, exp }`
- API Keyとの併用: 既存API Key認証も維持（後方互換）
- キーローテーション: 環境変数 `JWT_SECRET_KEY` / `JWT_PUBLIC_KEY` で管理

**RBAC実装**:
- Honoミドルウェアとして実装（`middleware/rbac.ts`）
- エンドポイント別の権限チェック
- 03_functional_requirements.md FR-USR-04のパーミッションマトリクスに準拠

**環境変数追加**:

| 変数名 | 説明 | デフォルト |
|--------|------|----------|
| `JWT_SECRET_KEY` | JWTシークレットキー（RS256秘密鍵） | なし（必須） |
| `JWT_PUBLIC_KEY` | JWT公開鍵（RS256） | なし（必須） |
| `JWT_ACCESS_TOKEN_EXPIRY` | アクセストークン有効期間 | `24h` |
| `JWT_REFRESH_TOKEN_EXPIRY` | リフレッシュトークン有効期間 | `7d` |

### [P3] 3.1.1 将来の認証拡張

- OAuth 2.0 / OIDC 対応
- 会社・帳簿レベルの権限スコープ（`user_permissions` テーブル）
- MFA（多要素認証）
- セッション管理

### 3.2 データ保護 [MVP]

| 項目 | 仕様 |
|------|------|
| 通信暗号化 | HTTPS（TLS 1.2以上）。MVP期間はリバースプロキシで終端 |
| 保存データ暗号化 | PostgreSQL のディスク暗号化はホスト環境に依存 |
| 機密フィールド | `metadata` 内の `bank_account`, `personal_info`, `ssn` は AI用ビューから除外 |
| API Key | bcrypt ハッシュ化保存 |
| ファイルストレージ | MinIO のバケットポリシーでアクセス制御 |

### [P3] 3.2.1 将来のデータ保護

- PostgreSQL TDE（Transparent Data Encryption）
- カラムレベル暗号化（PII フィールド）
- 証憑ファイルの暗号化保存
- KMS（Key Management Service）統合

### 3.3 入力バリデーション・攻撃対策 [MVP]

| 対策 | 実装方針 |
|------|---------|
| SQLインジェクション | Drizzle ORM のパラメータ化クエリ（生SQLは原則禁止） |
| XSS | API-only（HTMLレンダリングなし）。レスポンスは JSON のみ |
| CSRF | API Key 認証のためCSRFリスクは低い。Cookie認証導入時にCSRFトークンを追加 |
| パストラバーサル | ファイルアップロードのファイル名をUUIDで置換 |
| DoS | レート制限 + リクエストボディサイズ上限（20MB） |
| ファイルアップロード | MIME タイプ検証 + ファイルサイズ上限 |

### 3.4 ログ・監査 [MVP]

| 項目 | 仕様 |
|------|------|
| 操作ログ | `audit_logs` テーブルに全データ変更を記録 |
| 記録方式 | **アプリケーション層**（サービス層）で記録。DBトリガーでは行わない |
| 記録内容 | user_id, action, target_table, target_id, old_values, new_values, ip_address, timestamp |
| アクセスログ | API リクエストログ（stdout/ファイル） |
| ログ保持期間 | 監査ログ: 無期限保持（アーカイブ可）。アクセスログ: 90日 |

---

## 4. インフラ構成

### 4.1 MVP（Docker Compose）[MVP]

```yaml
# docker-compose.yml
version: "3.9"

services:
  ledger-api:
    build: ./packages/core
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://ledger:password@ledger-db:5432/ledger
      - MINIO_ENDPOINT=minio:9000
      - MINIO_ACCESS_KEY=${MINIO_ACCESS_KEY}
      - MINIO_SECRET_KEY=${MINIO_SECRET_KEY}
      - AI_PROVIDER=anthropic
      - AI_API_KEY=${AI_API_KEY}
      - NODE_ENV=production
    depends_on:
      ledger-db:
        condition: service_healthy
      minio:
        condition: service_started
    restart: unless-stopped

  ledger-db:
    image: postgres:16-alpine
    volumes:
      - pgdata:/var/lib/postgresql/data
    environment:
      - POSTGRES_DB=ledger
      - POSTGRES_USER=ledger
      - POSTGRES_PASSWORD=${DB_PASSWORD}
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ledger"]
      interval: 5s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    volumes:
      - minio-data:/data
    ports:
      - "9000:9000"
      - "9001:9001"
    environment:
      - MINIO_ROOT_USER=${MINIO_ACCESS_KEY}
      - MINIO_ROOT_PASSWORD=${MINIO_SECRET_KEY}
    restart: unless-stopped

volumes:
  pgdata:
  minio-data:
```

#### 4.1.1 Phase 2対応準備 ← 競合分析追加

> **競合分析**: 銀行連携をPhase 2から前倒し。MVP完了後3ヶ月で提供開始を目標。

**Phase 1 MVPでの事前準備**:
- Docker Compose設計時に銀行連携モジュール用のサービス定義枠を確保
- 環境変数で銀行APIキー設定を予約
- データベースに銀行連携用の事前テーブルを配置（05_database_design参照）
- カーネルAPIのWebhookエンドポイントをPhase 1で実装済みにする

**追加環境変数（Phase 2用予約）**:

| 変数名 | 説明 | Phase |
|--------|------|-------|
| `BANK_API_PROVIDER` | 銀行APIプロバイダ名 | 1.5 |
| `BANK_API_KEY` | 銀行APIキー | 1.5 |
| `BANK_SYNC_INTERVAL` | 自動同期間隔（分） | 1.5 |

### [P3] 4.2 クラウド構成

```
┌─────────────────────────────────────────────────────┐
│  Load Balancer (ALB / Cloud LB)                     │
│       │                                             │
│       ▼                                             │
│  ┌─────────────────────────────────────┐           │
│  │  Kubernetes Cluster                  │           │
│  │  ┌──────────┐  ┌──────────┐        │           │
│  │  │API Pod×3 │  │Worker Pod│        │           │
│  │  │(Hono)    │  │(バッチ)   │        │           │
│  │  └────┬─────┘  └────┬─────┘        │           │
│  │       │              │              │           │
│  └───────┼──────────────┼──────────────┘           │
│          │              │                           │
│  ┌───────▼──────┐ ┌────▼─────┐ ┌───────────────┐ │
│  │PostgreSQL    │ │Redis     │ │S3/GCS         │ │
│  │(マネージド)   │ │(キャッシュ)│ │(証憑ストレージ)│ │
│  │マルチAZ      │ │          │ │               │ │
│  └──────────────┘ └──────────┘ └───────────────┘ │
│                                                     │
│  ┌──────────────────────────────────────────────┐  │
│  │  Kafka / SQS (イベントバス)                    │  │
│  │  モジュール間連携                              │  │
│  └──────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

---

## 5. 技術スタック

### 5.1 MVP [MVP]

| レイヤー | 技術 | バージョン | 選定理由 |
|----------|------|-----------|----------|
| ランタイム | Node.js | 20 LTS | 安定性 + ESM サポート |
| 言語 | TypeScript | 5.x | 型安全 |
| APIフレームワーク | Hono | 4.x | 軽量・高速・ミドルウェア豊富 |
| ORM | Drizzle ORM | 0.3x | 型安全SQL・マイグレーション |
| DB | PostgreSQL | 16 | JSONB・信頼性・拡張性 |
| オブジェクトストレージ | MinIO | latest | S3互換・セルフホスト |
| バリデーション | Zod | 3.x | TypeScript ネイティブバリデーション |
| テスト | Vitest | 2.x | 高速・TypeScript ネイティブ |
| コンテナ | Docker / Docker Compose | - | ローカル・本番共通 |
| AI SDK | Vercel AI SDK | 4.x | マルチプロバイダ対応 |

### [P2以降] 5.2 将来追加

| レイヤー | 技術 | Phase | 用途 |
|----------|------|-------|------|
| キャッシュ | Redis | P2 | セッション・API結果キャッシュ |
| メッセージキュー | Kafka / SQS | P2 | イベント駆動連携 |
| コンテナオーケストレーション | Kubernetes | P3 | 本番スケーリング |
| モニタリング | Prometheus + Grafana | P2 | メトリクス監視 |
| ログ集約 | Loki / CloudWatch | P2 | ログ分析 |
| API Gateway | Kong / Nginx | P3 | 認証・レート制限・ルーティング |
| 分散DB統合 | ScalarDB | P4 | マルチDB統合 |

---

## 6. 開発プロセス要件

### 6.1 コーディング規約 [MVP]

| 項目 | ルール |
|------|--------|
| フォーマッター | Prettier（デフォルト設定） |
| リンター | ESLint（recommended + TypeScript） |
| コミット | Conventional Commits |
| ブランチ戦略 | GitHub Flow（main + feature branches） |
| PR レビュー | 必須（1 approve 以上） |
| テスト | マージ前にCI通過必須 |

### 6.2 テスト戦略 [MVP]

| テスト種別 | ツール | 対象 | カバレッジ目標 |
|-----------|--------|------|--------------|
| ユニットテスト | Vitest | サービス層、バリデーション | 80% |
| 統合テスト | Vitest + testcontainers | API エンドポイント + DB | 主要パス100% |
| E2Eテスト | - | （MVPでは省略） | - |

**テスト方針**:
- 仕訳の貸借一致チェックは最重要テスト対象
- レポート生成の正確性テスト（既知の仕訳セットから期待される試算表/PL/BSを検証）
- AI関連はモック化してテスト

### 6.3 プラグインランタイム要件 [P1] ← 競合分析追加

> **競合分析**: Odoo/ERPNextもプラグイン対応だが「AI最適化」されていない。当社のAIプラグインSDKが差別化の核。

**ランタイム仕様**:
- プラグインはHTTPエンドポイントとして動作（Webhook形式）
- カーネルからプラグインへのコールバック: POST リクエスト
- タイムアウト: デフォルト30秒（AI処理のため長め）
- リトライ: 3回（指数バックオフ）
- ヘルスチェック: `GET /health` エンドポイント必須

**リソース制限（将来のDocker Sandbox化用）**:
- メモリ上限: 512MB/プラグイン
- CPU上限: 0.5 vCPU/プラグイン
- ネットワーク: カーネルAPIへのアクセスのみ許可（Phase 1ではソフト制限）

**プラグインデプロイ形態**:
- Phase 1: 同一Docker Composeネットワーク内のサイドカーコンテナ
- Phase 2+: 独立コンテナ、プラグインレジストリからの自動デプロイ

### 6.4 CI/CD [MVP]

```
┌──────────┐    ┌──────────┐    ┌──────────┐
│  Push    │───▶│  CI      │───▶│  Deploy  │
│  (GitHub)│    │  (GitHub │    │  (手動)  │
│          │    │  Actions)│    │          │
└──────────┘    └──────────┘    └──────────┘
                     │
              ┌──────┴──────┐
              │ Lint        │
              │ Type Check  │
              │ Unit Tests  │
              │ Integration │
              │ Tests       │
              └─────────────┘
```

---

## 7. 監視・オブザーバビリティ

### 7.1 MVP [MVP]

| 項目 | 実装 |
|------|------|
| ヘルスチェック | `GET /api/v1/health`（DB + Storage接続確認） |
| アプリケーションログ | 構造化ログ（JSON形式）を stdout 出力 |
| ログレベル | `error`, `warn`, `info`, `debug`（環境変数で制御） |
| エラー追跡 | ログに `request_id` を付与し、リクエスト単位で追跡 |

**ログフォーマット**:
```json
{
  "level": "info",
  "timestamp": "2026-01-15T09:30:00.123Z",
  "request_id": "req_abc123",
  "method": "POST",
  "path": "/api/v1/journals",
  "status": 201,
  "duration_ms": 45,
  "user_id": "user-uuid"
}
```

### [P2] 7.2 拡張モニタリング

| 項目 | ツール |
|------|--------|
| メトリクス収集 | Prometheus |
| ダッシュボード | Grafana |
| アラート | Alertmanager |
| 分散トレーシング | OpenTelemetry |
| ログ集約 | Loki / Elasticsearch |

**主要メトリクス**:
- API レスポンスタイム（p50/p95/p99）
- リクエストレート（成功/エラー）
- DB コネクションプール使用率
- 仕訳登録件数（日次/月次）
- AI仕訳提案の信頼度分布
- ドラフト仕訳の滞留件数

---

## 8. データ管理

### 8.1 バックアップ [MVP]

| 項目 | 仕様 |
|------|------|
| 対象 | PostgreSQL 全データ + MinIO バケット |
| 方式 | `pg_dump` による論理バックアップ |
| 頻度 | 日次（cron推奨） |
| 保持期間 | 30日分 |
| 保存先 | ローカルディスクまたは外部ストレージ |

**バックアップスクリプト例**:
```bash
#!/bin/bash
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
pg_dump -U ledger -h localhost ledger \
  | gzip > /backups/ledger_${TIMESTAMP}.sql.gz
# 30日以上前のバックアップを削除
find /backups -name "ledger_*.sql.gz" -mtime +30 -delete
```

### 8.2 データ保持ポリシー [MVP]

| データ | 保持期間 | 備考 |
|--------|---------|------|
| 仕訳データ | 無期限 | 法的要件（帳簿保存義務: 7年 or 10年） |
| 証憑ファイル | 無期限 | 同上 |
| 監査ログ | 無期限（アーカイブ可） | 3ヶ月経過後はアーカイブテーブルへ |
| AI判断ログ | 無期限 | モデル改善・監査用 |
| アクセスログ | 90日 | トラブルシューティング用 |
| バックアップ | 30日 | ローテーション |

### [P3] 8.3 データアーカイブ

- 過年度データの低コストストレージへの移行
- コールドストレージ（S3 Glacier等）への証憑アーカイブ
- パーティションによる古いデータの分離

---

## 9. 国際化・ローカリゼーション

### 9.1 MVP [MVP]

| 項目 | 仕様 |
|------|------|
| 文字エンコーディング | UTF-8 |
| タイムゾーン | UTC で保存、表示時にクライアント側で変換 |
| 通貨 | `currencies` テーブルで ISO 4217 準拠。MVPは JPY + 主要通貨 |
| 日付形式 | ISO 8601（API）。表示形式はクライアント依存 |
| API メッセージ | 英語（エラーコードで判別。メッセージは参考情報） |

### [P3] 9.2 将来のi18n

- API レスポンスメッセージの多言語対応
- 勘定科目名の多言語マスタ
- 会計基準別テンプレート（JP GAAP / IFRS / US GAAP）

---

## 10. 外部連携

### 10.1 LLM プロバイダ [MVP]

| 項目 | 仕様 |
|------|------|
| 接続先 | Anthropic (Claude) / OpenAI / ローカル (Ollama) |
| 切り替え | `config/ai.yaml` でタスク別にプロバイダ/モデルを設定 |
| API Key管理 | 環境変数（`.env`）で管理。コードにハードコードしない |
| タイムアウト | 30秒（LLM API呼び出し） |
| リトライ | 最大3回（指数バックオフ） |
| フォールバック | プライマリ失敗時にセカンダリプロバイダへ切り替え |

### [P2] 10.2 銀行API

| 項目 | 仕様 |
|------|------|
| 接続方式 | Open Banking API / スクレイピング / ファイル取込 |
| 認証 | OAuth 2.0（銀行API側） |
| データ形式 | OFX / CSV / 独自JSON |

### [P2] 10.3 MCP Server

| 項目 | 仕様 |
|------|------|
| プロトコル | Model Context Protocol |
| 機能 | 仕訳CRUD、残高照会、レポート生成、科目辞書取得 |
| 認証 | ローカル接続（MCP設定ファイル経由） |

---

## 11. 環境構成

### 11.1 環境一覧 [MVP]

| 環境 | 用途 | DB | 備考 |
|------|------|------|------|
| local | 開発 | Docker PostgreSQL | docker compose up |
| test | CI/CD | testcontainers | 自動テスト用 |
| production | 本番 | Docker PostgreSQL | docker compose up -d |

### [P3] 11.2 将来の環境

| 環境 | 用途 | DB |
|------|------|------|
| staging | ステージング | マネージドPostgreSQL (小) |
| production | 本番 | マネージドPostgreSQL (HA) |

### 11.3 環境変数一覧 [MVP]

| 変数名 | 必須 | 説明 | 例 |
|--------|:---:|------|-----|
| `DATABASE_URL` | ○ | PostgreSQL 接続文字列 | `postgresql://user:pass@host:5432/db` |
| `DB_PASSWORD` | ○ | DB パスワード（compose用） | `secure_password` |
| `MINIO_ENDPOINT` | ○ | MinIO エンドポイント | `localhost:9000` |
| `MINIO_ACCESS_KEY` | ○ | MinIO アクセスキー | `minioadmin` |
| `MINIO_SECRET_KEY` | ○ | MinIO シークレットキー | `minioadmin` |
| `MINIO_BUCKET` | - | バケット名 | `documents`（デフォルト） |
| `AI_PROVIDER` | - | AI プロバイダ | `anthropic`（デフォルト） |
| `AI_API_KEY` | △ | AI API キー | `sk-...` |
| `AI_MODEL` | - | AI モデル名 | `claude-sonnet-4-5-20250929` |
| `PORT` | - | API ポート | `3000`（デフォルト） |
| `NODE_ENV` | - | 実行環境 | `production` |
| `LOG_LEVEL` | - | ログレベル | `info`（デフォルト） |
| `CLOSED_PERIODS` | - | 締め済み期間（カンマ区切り） | `2026-01,2026-02` |
| `RATE_LIMIT_PER_MIN` | - | レート制限 | `100`（デフォルト） |
| `MAX_UPLOAD_SIZE_MB` | - | アップロード上限 | `20`（デフォルト） |

---

## 12. デプロイ手順

### 12.1 初回セットアップ [MVP]

```bash
# 1. リポジトリをクローン
git clone <repo-url>
cd accounting-ecosystem

# 2. 環境変数を設定
cp .env.example .env
# .env を編集

# 3. コンテナを起動
docker compose up -d

# 4. DBマイグレーションを実行
docker compose exec ledger-api npm run db:migrate

# 5. 初期データ（通貨マスタ等）を投入
docker compose exec ledger-api npm run db:seed

# 6. ヘルスチェック
curl http://localhost:3000/api/v1/health

# 7. 管理者ユーザーの API Key を発行
docker compose exec ledger-api npm run create-admin
```

### 12.2 アップデート手順 [MVP]

```bash
# 1. 最新コードを取得
git pull origin main

# 2. コンテナを再ビルド・再起動
docker compose up -d --build

# 3. マイグレーションを実行
docker compose exec ledger-api npm run db:migrate

# 4. ヘルスチェック
curl http://localhost:3000/api/v1/health
```

---

## 13. 制約事項

### 13.1 MVP での制約

| 制約 | 理由 | 解消フェーズ |
|------|------|-------------|
| 単一会社のみ | マルチテナント設計はPhase 3 | P3 |
| 単一帳簿のみ | 複数帳簿（IFRS等）はPhase 3 | P3 |
| API Key認証のみ | OAuth/OIDCはPhase 3 | P3 |
| Web UIなし | API-firstで構築。UIはPhase 3 | P3 |
| 水平スケーリング不可 | 単一プロセス。K8sはPhase 3 | P3 |
| 期間ロックは簡易版 | 環境変数ベース。正式版はPhase 3 | P3 |
| イベントバスなし | モジュール間の同期連携のみ | P2 |
| キャッシュなし | 全クエリがDB直接アクセス | P2 |

### 13.2 技術的制約

| 制約 | 対応 |
|------|------|
| LLM のレイテンシ | AI仕訳提案は非同期処理可能に設計 |
| LLM のコスト | タスク別にモデルサイズを最適化（分類は小モデル、抽出は大モデル） |
| PostgreSQL の単一ノード制限 | Phase 4 でパーティション/シャーディングを検討 |
| ファイルサイズ上限 | 20MB。大容量ファイルは分割アップロードを検討 |

---

## 14. 要件トレーサビリティ

| システム要件 | 対応する業務要件 |
|-------------|----------------|
| パフォーマンス (§1) | BR-NF-02 (拡張性) |
| 可用性 (§2) | BR-NF-01 (セルフホスト/クラウド) |
| セキュリティ (§3) | BR-AUTH-01 (ユーザー管理), BR-AUTH-02 (監査ログ), BR-NF-03 (コンプライアンス) |
| インフラ (§4) | BR-NF-01 (セルフホスト/クラウド) |
| データ管理 (§8) | BR-CORE-05 (変更履歴・監査証跡), BR-NF-03 (コンプライアンス) |
| 外部連携 (§10) | BR-DAILY-02 (AI自動仕訳), BR-MOD-01 (モジュール追加) |
| 国際化 (§9) | BR-NF-04 (多通貨) |

---

## 変更履歴

| バージョン | 日付 | 変更内容 |
|-----------|------|----------|
| 0.1.0 | 2026-02-07 | 初版作成。パフォーマンス/可用性/セキュリティ/インフラ/技術スタック/開発プロセス/監視/データ管理/国際化/外部連携/環境/デプロイ/制約 |
| 0.2.0 | 2026-02-07 | Codex CLIレビュー反映: 監査ログの記録方式（アプリ層）を明記 |
| 0.3.0 | 2026-02-08 | 競合分析に基づく追加: JWT認証(3.1.2)、プラグインランタイム(6.3)、外部サービスSLA(1.3)、Phase 2準備(4.1.1) |
