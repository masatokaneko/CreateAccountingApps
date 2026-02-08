# コントリビューションガイド

AI Accounting Ecosystem へのコントリビューションを歓迎します。このドキュメントでは、開発環境のセットアップからPRの作成までの手順を説明します。

## 開発環境セットアップ

### 必要なソフトウェア

- Node.js 20 以上
- Docker / Docker Compose
- Git

### 手順

```bash
# 1. リポジトリをクローン
git clone https://github.com/your-org/CreateAccountingApps.git
cd CreateAccountingApps

# 2. Docker Compose で PostgreSQL と MinIO を起動
docker compose up -d

# 3. 依存パッケージをインストール
npm install

# 4. 環境変数を設定
cp .env.example .env

# 5. JWT 鍵ペアを生成
mkdir -p keys
openssl genrsa -out keys/private.pem 2048
openssl rsa -in keys/private.pem -pubout -out keys/public.pem

# 6. データベースマイグレーション
npm run db:migrate -w packages/core

# 7. シードデータ投入
npm run db:seed -w packages/core

# 8. 開発サーバー起動
npm run dev:core   # API サーバー (ポート 3000)
npm run dev:web    # Web UI (ポート 5173)
```

## コーディング規約

- **言語**: TypeScript（strict モード）
- **モジュール**: ESM（`"type": "module"`）
- **ORM**: Drizzle ORM（SQL ファーストなスキーマ定義）
- **API フレームワーク**: Hono
- **フロントエンド**: React 19 + Mantine v7 + TanStack Query
- **フォーマッタ**: Prettier
- **リンター**: ESLint

### 命名規則

| 対象 | 規則 | 例 |
|------|------|----|
| ファイル名 | kebab-case | `journal-service.ts` |
| 変数・関数 | camelCase | `createJournal()` |
| 型・クラス | PascalCase | `JournalEntry` |
| DB カラム | snake_case | `created_at` |
| 環境変数 | UPPER_SNAKE_CASE | `DATABASE_URL` |

## ブランチ戦略

- メインブランチ: `main`
- 機能ブランチ: `feature/xxx`（例: `feature/bank-reconciliation`）
- バグ修正: `fix/xxx`（例: `fix/journal-validation`）
- ドキュメント: `docs/xxx`

```bash
# 作業ブランチを作成
git checkout -b feature/your-feature main
```

## Pull Request の出し方

1. 作業ブランチで変更をコミット
2. 型チェックとテストが通ることを確認（下記参照）
3. `main` ブランチに向けてPRを作成
4. PRの説明には以下を含めてください:
   - 変更の概要
   - 関連する Issue 番号（あれば）
   - テスト方法

## テストの書き方・実行方法

テストフレームワークは **Vitest** を使用しています。

### テスト実行

```bash
# 全テスト実行
npm test

# core パッケージのみ
npm run test -w packages/core

# web パッケージのみ
npm run test -w packages/web

# ウォッチモード
npm run test:watch -w packages/core

# カバレッジ付き
npm run test:coverage -w packages/core
```

### テストファイルの配置

- テストファイルは `__tests__/` ディレクトリまたはソースファイルと同階層に配置
- ファイル名は `*.test.ts` または `*.test.tsx`

### 型チェック・リント

```bash
# 型チェック（core + web）
npm run typecheck

# リント
npm run lint
```

PRを出す前に必ず以下を実行してください:

```bash
npm run typecheck && npm run lint && npm test
```

## コミットメッセージ規約

以下のプレフィックスを使用してください:

| プレフィックス | 用途 |
|---------------|------|
| `feat:` | 新機能 |
| `fix:` | バグ修正 |
| `docs:` | ドキュメントの変更 |
| `refactor:` | リファクタリング |
| `test:` | テストの追加・修正 |
| `chore:` | ビルド設定や依存関係の更新 |

例:

```
feat: 仕訳の一括登録APIを追加
fix: 試算表の貸借不一致を修正
docs: CONTRIBUTING.md を追加
```

## 質問・相談

Issue を作成するか、Discussions でお気軽にご連絡ください。
