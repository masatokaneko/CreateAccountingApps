# 開発ガイド

**バージョン**: 0.1.0  |  **最終更新**: 2026-02-09

---

## 1. ディレクトリ構成

npm workspaces によるモノレポ構成。Phase 1 MVP は `packages/core`（会計カーネル API）と `packages/web`（Web UI）の2パッケージです。

```
packages/core/src/
├── index.ts              # Hono アプリ起動・ミドルウェアチェーン・ルート登録
├── api/
│   ├── routes/           # ルートハンドラ（エンドポイント定義）
│   ├── middleware/        # 認証・RBAC・バリデーション・監査ログ等
│   ├── errors.ts         # ApiError クラス（エラーコード → HTTP ステータス）
│   ├── helpers.ts        # ok(), getValidatedBody(), getRequestId()
│   └── types.ts          # AppEnv 型定義（Hono コンテキスト変数）
├── services/             # ビジネスロジック層
├── repositories/         # データアクセス層（Drizzle ORM クエリ）
├── validators/           # Zod バリデーションスキーマ
├── db/
│   ├── schema/           # Drizzle テーブル定義 + ビュー定義
│   ├── migrations/       # マイグレーションファイル
│   ├── index.ts          # DB 接続管理
│   ├── migrate.ts        # マイグレーション実行
│   └── seed.ts           # シードデータ投入
├── config/
│   └── env.ts            # 環境変数の Zod バリデーション（シングルトン）
└── types/
    ├── api.ts            # API レスポンス/エラー型
    └── domain.ts         # ドメインモデル型
```

| フォルダ | 責務 |
|---------|------|
| `api/routes/` | HTTP リクエスト受付・レスポンス返却。各ファイルが `Hono<AppEnv>` を作成し `index.ts` で登録 |
| `api/middleware/` | 認証、RBAC、バリデーション、監査ログ、レート制限、セキュリティヘッダ、エラーハンドリング |
| `services/` | ビジネスロジック。状態遷移ルール、バリデーション、複数リポジトリの調整 |
| `repositories/` | Drizzle ORM による CRUD。SQL クエリ構築・トランザクション管理 |
| `validators/` | Zod スキーマによるリクエストボディの型安全なバリデーション |
| `db/schema/` | テーブル・ビューの宣言的定義 |
| `config/` | 環境変数バリデーションと型安全アクセス |
| `types/` | ドメインモデルと API レスポンスの型定義 |

---

## 2. 設計パターン

### レイヤードアーキテクチャ

依存の方向は **上から下への一方通行** です。

```
Routes（API 層）→ Services（ビジネスロジック層）→ Repositories（データアクセス層）→ Drizzle ORM → PostgreSQL
```

**Routes**: HTTP メソッド/パス定義、RBAC・バリデーションミドルウェア適用、Service 呼び出し、レスポンス返却。Repository を直接呼び出さない。

**Services**: ドメインルール適用（貸借バランス検証、状態遷移チェック等）、`ApiError` のスロー。DB に直接アクセスせず必ず Repository 経由。

**Repositories**: Drizzle ORM での CRUD、フィルタ・ソート・ページネーション、`db.transaction()` によるトランザクション管理。

### ミドルウェアチェーン（実行順序）

```
security-headers → cors → requestId → error → auth → rbac → audit → rate-limit
```

### エラーハンドリング

`ApiError` クラスで型安全なエラーコードと HTTP ステータスをマッピングします。`errorMiddleware` が統一フォーマット `{ ok: false, error: { code, message, request_id } }` で返却します。

### バリデーション

Zod スキーマを `validate()` ミドルウェアで適用。バリデーション済みボディは `getValidatedBody<T>(c)` で型安全に取得します。

---

## 3. 命名規則

| 対象 | 規則 | 例 |
|------|------|----|
| ファイル名 | kebab-case | `journal-service.ts` |
| 変数・関数 | camelCase | `createJournal()` |
| 型・クラス | PascalCase | `JournalEntry` |
| DB カラム | snake_case | `created_at` |
| API フィールド | snake_case | `journal_date` |
| 環境変数 | UPPER_SNAKE_CASE | `DATABASE_URL` |

ファイル命名パターン: バリデータ `*.schema.ts` / リポジトリ `*.repo.ts` / サービス `*.service.ts` / ルート 複数形リソース名 / テスト `*.test.ts`（`__tests__/` ディレクトリ配下）

---

## 4. 新しいエンドポイント追加手順

### Step 1: バリデータ作成（`src/validators/`）

```typescript
// src/validators/tag.schema.ts
import { z } from 'zod';

export const createTagSchema = z.object({
  name: z.string().min(1).max(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});
export type CreateTagInput = z.infer<typeof createTagSchema>;
```

### Step 2: リポジトリ作成（`src/repositories/`）

```typescript
// src/repositories/tag.repo.ts
import { getDb } from '../db/index.js';
import { tags } from '../db/schema/index.js';

export const tagRepo = {
  async findAll() {
    return getDb().select().from(tags);
  },
  async create(data: { name: string; color?: string }) {
    const rows = await getDb().insert(tags).values(data).returning();
    return rows[0]!;
  },
};
```

### Step 3: サービス作成（`src/services/`）

```typescript
// src/services/tag.service.ts
import { ApiError } from '../api/errors.js';
import { tagRepo } from '../repositories/tag.repo.js';
import type { CreateTagInput } from '../validators/tag.schema.js';

export const tagService = {
  async createTag(input: CreateTagInput) {
    // ビジネスルールの適用
    return tagRepo.create(input);
  },
  async listTags() {
    return tagRepo.findAll();
  },
};
```

### Step 4: ルート作成（`src/api/routes/`）

```typescript
// src/api/routes/tags.ts
import { Hono } from 'hono';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/rbac.js';
import { ok, getValidatedBody } from '../helpers.js';
import { tagService } from '../../services/tag.service.js';
import { createTagSchema, type CreateTagInput } from '../../validators/tag.schema.js';
import type { AppEnv } from '../types.js';

export const tagRoutes = new Hono<AppEnv>();

tagRoutes.get('/tags', async (c) => ok(c, await tagService.listTags()));
tagRoutes.post('/tags', requireRole('admin', 'editor'), validate(createTagSchema), async (c) => {
  const tag = await tagService.createTag(getValidatedBody<CreateTagInput>(c));
  return ok(c, tag, 201);
});
```

### Step 5: ルート登録（`src/index.ts`）

```typescript
import { tagRoutes } from './api/routes/tags.js';
app.route('/', tagRoutes);
```

### Step 6: テスト作成

バリデータのユニットテスト + サービス層の統合テストを作成（[テストガイド](./03_testing-guide.md)参照）。

---

## 5. コミットメッセージ規約

日本語 + Conventional Commits プレフィックスを使用。

| プレフィックス | 用途 | 例 |
|---------------|------|----|
| `feat:` | 新機能 | `feat: 仕訳の一括登録APIを追加` |
| `fix:` | バグ修正 | `fix: 試算表の貸借不一致を修正` |
| `docs:` | ドキュメント | `docs: API リファレンスを更新` |
| `refactor:` | リファクタリング | `refactor: エラーハンドリングを整理` |
| `test:` | テスト | `test: 損益計算書のテストを追加` |
| `chore:` | ビルド・依存関係 | `chore: Drizzle ORM を更新` |

---

## 6. PR チェックリスト

```bash
# 必須チェック（PR 前に必ず実行）
npm run typecheck && npm run lint && npm test
```

- [ ] 型チェック・リント・全テストがパス
- [ ] レイヤードアーキテクチャの依存方向を遵守（Routes → Services → Repositories）
- [ ] 命名規則に従っている
- [ ] 新エンドポイントにバリデーションスキーマと RBAC 設定がある
- [ ] エラーケースで `ApiError` を使用
- [ ] 監査対象アクションに `c.set('audit', ...)` を設定
- [ ] 新機能のユニットテストを追加
- [ ] API 変更時は `docs/04_reference/01_api-reference.md` を更新
- [ ] DB スキーマ変更時はマイグレーションファイルを生成
