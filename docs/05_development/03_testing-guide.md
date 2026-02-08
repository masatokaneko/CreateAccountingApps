# テストガイド

**バージョン**: 0.1.0  |  **最終更新**: 2026-02-09

---

## 1. テストフレームワーク

**Vitest** を使用。主な設定（`packages/core/vitest.config.ts`）:

- `globals: true` — `describe`, `it`, `expect` をインポート不要で利用可能
- `environment: 'node'`
- `fileParallelism: false` / `singleFork: true` — DB 共有のためテストを直列実行
- カバレッジプロバイダー: V8

---

## 2. テストファイルの配置規則

対象モジュールの **`__tests__/` サブディレクトリ** に `<ファイル名>.test.ts` として配置します。

```
src/services/__tests__/journal.service.test.ts    ← journal.service.ts のテスト
src/services/__tests__/auth.service.test.ts       ← auth.service.ts のテスト
src/repositories/__tests__/report.repo.test.ts    ← report.repo.ts のテスト
src/validators/__tests__/journal.schema.test.ts   ← journal.schema.ts のテスト
```

vitest の include 設定: `tests/**/*.test.ts` と `src/**/*.test.ts` の両方が対象。

---

## 3. テスト実行コマンド

```bash
npm test                                   # 全パッケージ
npm run test -w packages/core              # core のみ
npm run test -w packages/web               # web のみ
npm run test:watch -w packages/core        # ウォッチモード
npm run test:coverage -w packages/core     # カバレッジ付き
```

PR 前の必須チェック:

```bash
npm run typecheck && npm run lint && npm test
```

---

## 4. ユニットテストの書き方

### バリデータのテスト（外部依存なし）

```typescript
import { describe, it, expect } from 'vitest';
import { createJournalSchema } from '../journal.schema.js';

describe('createJournalSchema', () => {
  const validInput = {
    journal_date: '2025-01-15',
    description: 'Test entry',
    lines: [
      { account_code: '1110', amount: '1000.00' },
      { account_code: '6000', amount: '-1000.00' },
    ],
  };

  it('should accept valid balanced input', () => {
    expect(createJournalSchema.safeParse(validInput).success).toBe(true);
  });

  it('should reject unbalanced lines', () => {
    const result = createJournalSchema.safeParse({
      ...validInput,
      lines: [
        { account_code: '1110', amount: '1000.00' },
        { account_code: '6000', amount: '-500.00' },
      ],
    });
    expect(result.success).toBe(false);
  });
});
```

### サービス層のテスト（DB 依存）

環境設定をモックし、テスト用 DB を使用します。

```typescript
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { getDb } from '../../db/index.js';

// 環境設定モック（全テスト共通パターン）
vi.mock('../../config/env.js', () => ({
  getClosedPeriods: () => [],
  getEnv: () => ({
    DATABASE_URL: process.env.DATABASE_URL,
    CLOSED_PERIODS: '',
    NODE_ENV: 'test',
  }),
}));

// モック設定後に動的インポート
const { journalService } = await import('../journal.service.js');

let db = getDb(process.env.DATABASE_URL!);

afterAll(async () => {
  await db.execute(sql`DELETE FROM journal_lines`);
  await db.execute(sql`DELETE FROM journals`);
});

describe('journalService', () => {
  beforeEach(async () => {
    await db.execute(sql`DELETE FROM journal_lines`);
    await db.execute(sql`DELETE FROM journals`);
  });

  it('should create a draft journal', async () => {
    const result = await journalService.createJournal({
      journal_date: '2025-01-15',
      lines: [
        { account_code: '1110', amount: '1000.00' },
        { account_code: '6000', amount: '-1000.00' },
      ],
    });
    expect(result.status).toBe('draft');
    expect(result.lines).toHaveLength(2);
  });
});
```

**テスト構造パターン**: (1) `vi.mock()` で `config/env.js` をモック (2) 動的 `import()` でモジュールロード (3) `beforeEach` でデータクリーンアップ (4) `afterAll` で最終クリーンアップ

---

## 5. API 統合テストの書き方

リポジトリ層のテストでは実 DB にクエリを発行し、レポート機能等の正確性を検証します。

```typescript
// ヘルパー: 確定済み仕訳を作成
async function createConfirmedJournal(date: string, lines: Array<{ account_code: string; amount: string }>) {
  const created = await journalService.createJournal({ journal_date: date, description: 'test', lines });
  await journalService.confirmJournal(created.journalId);
  return created;
}

it('should compute trial balance', async () => {
  await createConfirmedJournal('2025-01-10', [
    { account_code: '1110', amount: '5000.00' },
    { account_code: '6000', amount: '-5000.00' },
  ]);
  const tb = await reportRepo.getTrialBalance({ date_to: '2025-12-31' });
  expect(tb.totals.is_balanced).toBe(true);
});
```

テスト用 DB にはシードデータ（勘定科目マスタ等）が必要です。符号モデル（正=借方、負=貸方）に注意してください。

---

## 6. テストヘルパー/ユーティリティ

### 環境設定モック（全テスト共通）

```typescript
vi.mock('../../config/env.js', () => ({
  getClosedPeriods: () => [],
  getEnv: () => ({ DATABASE_URL: process.env.DATABASE_URL, CLOSED_PERIODS: '', NODE_ENV: 'test' }),
}));
```

### データクリーンアップ（FK 制約順序に注意）

```typescript
await db.execute(sql`DELETE FROM journal_lines`);
await db.execute(sql`DELETE FROM journals`);
```

### 認証テスト用 RSA キーペア生成

```typescript
import { generateKeyPairSync } from 'node:crypto';
const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
// テスト用一時ファイルに書き出し、afterAll で rmSync() により削除
```

---

## 7. カバレッジ目標

```bash
npm run test:coverage -w packages/core
```

| メトリクス | 目標 |
|-----------|------|
| Statements | 70% 以上 |
| Branches | 60% 以上 |
| Functions | 70% 以上 |
| Lines | 70% 以上 |

**優先カバー領域**: (1) バリデータ — 正常系・異常系の網羅 (2) サービス層 — ビジネスロジックと状態遷移 (3) リポジトリ層 — レポート系クエリの正確性 (4) ミドルウェア — 認証・認可の境界値
