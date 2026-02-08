# AIファースト会計エコシステム — システム全体コンセプト

> **「AIが直接読み書きすることを前提にした、自己ホスト可能な"会計カーネル＋外付けモジュール＋AIプラグイン"型OSS会計エコシステム」**

**バージョン**: 0.6.0
**最終更新**: 2026-02-08
**ステータス**: ドラフト

---

## 0. 設計原則

| # | 原則 | 説明 |
|---|------|------|
| 1 | **AIファースト** | 人間UIではなく、AI（LLM・エージェント）が主なクライアント。日々の仕訳作成・分析・確認はAIエージェントとの対話が中心 |
| 2 | **カーネル最小主義** | 会計の本質（仕訳・元帳・残高・会計期間・会社/帳簿/部門）だけをコアに持ち、それ以外は外付け |
| 3 | **APIファースト** | CLIもGUIもなくても、APIだけでシステムが完全に動作する |
| 4 | **マイクロサービス＋プラグイン** | 補助簿・業務ロジック・AI処理はすべて独立サービス。結果の仕訳だけをカーネルに登録 |
| 5 | **データ主権** | 会計データは常にユーザーの管理下。AIへの情報開示はポリシーで制御 |
| 6 | **OSSかつセルフホスト** | Docker Compose一発で起動。ソースは完全公開。どのデータがどのAIに渡っているかが透明 |
| 7 | **YAGNI** | 不要な機能を盛り込まない。必要になった時点でプラグインとして追加 |
| 8 | **ACID厳守** | 会計カーネルは単一RDBで一貫性を強く保証。分散トランザクションは初期に持ち込まない |
| 9 | **スケーラブル設計** | MVPはローカルDocker。将来はKubernetes＋マネージドDB＋マルチテナントまで見据える |

---

## 1. ビジョン

### 1.1 一言でいうと

単なるローカル会計ソフトではなく、**企業活動に関わる取引全体を載せられる会計プラットフォーム（PF）／エコシステム**。

- 人間向けUIを主役にしない
  → レシート撮影・銀行連携セットアップなどの操作はあるが、日々の仕訳作成・分析・確認は**AIエージェントとの対話**が中心
- 企業の取引（売上・仕入・在庫・給与・銀行・カード・ファイナンス・連結など）を、すべて同じPF上の「モジュール」として載せられる
- コア部分（会計カーネル）はOSS／自己ホスト可能で、ローカルでもクラウドでも同じコンセプトで動く

### 1.2 コンセプトの5本柱

1. **会計カーネルは薄く・普遍的・ACID厳守**
   - 勘定科目・仕訳・元帳・残高・会計期間・会社／帳簿／部門という「会計的事実」のみを責務とする

2. **業務ロジック・補助簿はすべて外付けモジュール**
   - 請求、支払、在庫、給与、銀行・カード、受発注、ファイナンス、連結などは独立コンポーネント
   - 各モジュールは自分のDBを持てるが、「結果としての仕訳」をカーネルに登録することで一元化

3. **AIを"一級クライアント"として設計**
   - AI向けに最初からDBスキーマ・ビュー・APIを用意
   - 入力AI（証憑→仕訳）、分析AI（自然言語→レポート）、運用AI（異常検知・データ品質）までをPF上で扱う

4. **ローカル〜クラウド〜マルチテナントまで見据える**
   - MVPはDocker Composeでローカル起動できる単一会社版
   - 将来はKubernetes＋マネージドDB上で複数企業・連結・部門会計を回せる

5. **分散トランザクションは"後から外付け"**
   - 初期は単一PostgreSQLで完結
   - 外付けモジュールが複数DBに広がった後、必要であればScalarDB＋MCPをDBアクセス層の裏側に差し込む設計

---

## 2. 全体アーキテクチャ

### 2.1 4レイヤ構造

```
┌─────────────────────────────────────────────────────────────┐
│  Layer 1: クライアント層                                      │
│  ┌───────────┐  ┌──────────────┐  ┌──────────────────────┐ │
│  │ Web UI    │  │ AI エージェント│  │ 外部SaaS / ERP      │ │
│  │ CLI       │  │ (入力/分析/  │  │ (freee, QBO, etc.)  │ │
│  │           │  │  運用)       │  │                      │ │
│  └─────┬─────┘  └──────┬───────┘  └──────────┬───────────┘ │
├────────┼────────────────┼────────────────────┼──────────────┤
│  Layer 2: インターフェース層                                   │
│        │                │                    │               │
│        ▼                ▼                    ▼               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  REST API (/api/v1/*)                                │   │
│  │  AI用ビュー (v_flat_transactions, v_ai_safe_*)       │   │
│  │  Webhook / イベントサブスクリプション                    │   │
│  │  (将来: GraphQL)                                     │   │
│  └──────────────────────┬───────────────────────────────┘   │
├─────────────────────────┼───────────────────────────────────┤
│  Layer 3: 会計カーネル層 (Ledger Core)                        │
│                         ▼                                    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  accounts / journals / journal_lines                  │   │
│  │  tax_classes / currencies / currency_rates            │   │
│  │  documents / ai_annotations                          │   │
│  │  users / audit_logs                                  │   │
│  │  ──────────────────────────────────────              │   │
│  │  (将来) companies / books / divisions                │   │
│  │  (将来) fiscal_periods / balances                    │   │
│  │  (将来) dimensions / dimension_links                 │   │
│  │  (将来) intercompany_links / consolidation_entries   │   │
│  └──────────────────────┬───────────────────────────────┘   │
│                         │                                    │
│                    PostgreSQL                                │
├─────────────────────────┼───────────────────────────────────┤
│  Layer 4: モジュール＆統合層                                   │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌──────────┐ │
│  │銀行    │ │請求    │ │在庫    │ │給与    │ │連結会計  │ │
│  │カード  │ │売掛    │ │原価    │ │人事    │ │          │ │
│  └───┬────┘ └───┬────┘ └───┬────┘ └───┬────┘ └────┬─────┘ │
│      └──────────┴──────────┴──────────┴───────────┘        │
│                         │                                    │
│          POST /api/v1/journals  (結果の仕訳を登録)            │
│          GET  /api/v1/balances  (残高を参照)                  │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 コア vs モジュールの責務分担

| 領域 | 会計カーネルが担当 | モジュールが担当 |
|------|----------------|----------------|
| 仕訳構造 | 勘定科目・仕訳・残高・会計期間の統一ルール | 自サービスの取引 → どんな仕訳を切るか |
| 会計基準 | 帳簿（book）・会社（company）・部門（division）の軸 | 各国基準に応じた評価・償却・税計算ロジック |
| 銀行・カード | 「残高」「入出金」を表す勘定科目のみ | 外部API連携・入出金取引の読取・仕訳化 |
| 受発注 | 仕入・売上の勘定科目 | 発注→検収→請求→支払の業務ワークフロー |
| 連結・M&A | インタカンパニー識別の最小リンク | 連結・消去仕訳の計算・登録 |
| AIログ | 仕訳・証憑とAI出力の紐付け保存 | モデル選択・プロンプト設計・改善ロジック |

---

## 3. 会計カーネル データモデル

UIではなく**AIが主なクライアント**になる前提で設計する。

### 3.1 MVP必須テーブル

#### (1) `accounts` — 勘定科目の辞書

会計の「語彙リスト」。AIはこの辞書を見て「どの勘定を使うか」を推論する。

```sql
CREATE TABLE accounts (
    account_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_code      VARCHAR(20) NOT NULL UNIQUE,
    account_name      VARCHAR(200) NOT NULL,
    account_type      VARCHAR(20) NOT NULL
                      CHECK (account_type IN (
                          'asset', 'liability', 'equity', 'revenue', 'expense'
                      )),
    normal_balance    VARCHAR(6) NOT NULL
                      CHECK (normal_balance IN ('debit', 'credit')),
    parent_account_id UUID REFERENCES accounts(account_id),
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    metadata          JSONB DEFAULT '{}',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

- 階層構造（`parent_account_id`）により「上位カテゴリ→下位科目」の意味をAIが学習しやすい
- `metadata`：IFRS／日本基準／業種別属性など、スキーマに乗らない属性を拡張可能

#### (2) `journals` / `journal_lines` — 会計的事実の器

すべてのモジュール・AIは、**最終的にここへの書き込み／読み出しを行うだけ**。

```sql
CREATE TABLE journals (
    journal_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_date  DATE NOT NULL,
    description   TEXT,
    source_type   VARCHAR(50),
        -- 'invoice', 'bank_statement', 'ai_auto', 'manual', 'plugin:<name>'
    source_id     UUID,               -- documents テーブルへのリンク
    status        VARCHAR(20) NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'confirmed', 'reversed')),
    fiscal_period VARCHAR(7),         -- 'YYYY-MM' 形式
    created_by    VARCHAR(200),       -- ユーザーID or AIモデルID
    metadata      JSONB DEFAULT '{}',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE journal_lines (
    line_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_id         UUID NOT NULL REFERENCES journals(journal_id)
                       ON DELETE CASCADE,
    account_id         UUID NOT NULL REFERENCES accounts(account_id),
    line_no            SMALLINT NOT NULL,
    amount             NUMERIC(18,2) NOT NULL CHECK (amount <> 0),
    currency           VARCHAR(3) NOT NULL DEFAULT 'JPY',
    amount_in_currency NUMERIC(18,2),   -- 外貨建ての場合の原通貨額
    tax_class_id       UUID REFERENCES tax_classes(tax_class_id),
    description        TEXT,
    tags               JSONB DEFAULT '[]',
    ai_suggested       BOOLEAN NOT NULL DEFAULT FALSE,
    ai_confidence      NUMERIC(3,2) CHECK (ai_confidence BETWEEN 0 AND 1),
    metadata           JSONB DEFAULT '{}',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 仕訳の貸借一致制約（アプリケーション層 + トリガーで強制）
-- SUM(amount) = 0 per journal_id
```

#### (3) `tax_classes` / `currencies` / `currency_rates` — 有限選択肢マスタ

LLMに「どの税区分を選んで良いか」を明示的に渡せる有限集合。

```sql
CREATE TABLE tax_classes (
    tax_class_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tax_code     VARCHAR(20) NOT NULL UNIQUE,
    tax_name     VARCHAR(100) NOT NULL,
    rate         NUMERIC(5,4) NOT NULL,  -- 0.1000 = 10%
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    metadata     JSONB DEFAULT '{}'
);

CREATE TABLE currencies (
    currency_code  VARCHAR(3) PRIMARY KEY,  -- ISO 4217
    currency_name  VARCHAR(100) NOT NULL,
    decimal_places SMALLINT NOT NULL DEFAULT 2,
    is_active      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE currency_rates (
    rate_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    base_currency   VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    target_currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    rate            NUMERIC(18,8) NOT NULL,
    rate_date       DATE NOT NULL,
    source          VARCHAR(100),  -- 'ecb', 'boj', 'manual'
    UNIQUE (base_currency, target_currency, rate_date)
);
```

#### (4) `documents` — 原始証憑ストア

レシート・請求書・契約書・銀行明細など。
`journals.source_id` と関係付けることで「この仕訳はこのPDFからAIが生成した」という追跡が可能。後で別のAIによる再解釈も可能。

```sql
CREATE TABLE documents (
    document_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_url    TEXT NOT NULL,
    file_type   VARCHAR(50),         -- 'pdf', 'image', 'csv', 'email'
    raw_text    TEXT,                -- OCR／テキスト抽出結果
    source      VARCHAR(100),        -- 'email', 'api', 'upload'
    status      VARCHAR(20) NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'processed', 'failed', 'archived')),
    metadata    JSONB DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### (5) `ai_annotations` — AIの判断ログ

どのモデルがどの対象にどういう判断をしたか。将来、別モデルに切り替えたり、AIの判断を再検証する際の土台。

```sql
CREATE TABLE ai_annotations (
    annotation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_table  VARCHAR(50) NOT NULL,
    target_id     UUID NOT NULL,
    model_name    VARCHAR(100) NOT NULL,  -- 'claude-sonnet-4-5-20250929', 'gpt-4o' etc.
    task_type     VARCHAR(50) NOT NULL,   -- 'classify', 'extract', 'explain', 'validate'
    input_summary TEXT,
    output_json   JSONB NOT NULL,
    confidence    NUMERIC(3,2) CHECK (confidence BETWEEN 0 AND 1),
    processing_ms INTEGER,               -- レイテンシ計測
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_annotations_target
    ON ai_annotations(target_table, target_id);
```

#### (6) `users` / `audit_logs` — ユーザーと監査ログ

誰がどの仕訳やマスタを操作したかを記録。

```sql
CREATE TABLE users (
    user_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username   VARCHAR(100) NOT NULL UNIQUE,
    email      VARCHAR(255),
    role       VARCHAR(50) NOT NULL DEFAULT 'editor'
               CHECK (role IN ('admin', 'editor', 'viewer', 'ai_agent')),
    is_active  BOOLEAN NOT NULL DEFAULT TRUE,
    metadata   JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
    log_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID REFERENCES users(user_id),
    action       VARCHAR(50) NOT NULL,  -- 'create', 'update', 'delete', 'confirm', 'reverse'
    target_table VARCHAR(50) NOT NULL,
    target_id    UUID NOT NULL,
    old_values   JSONB,
    new_values   JSONB,
    ip_address   VARCHAR(45),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_target
    ON audit_logs(target_table, target_id);
```

#### (7) `tags` / `entity_tags` — 汎用タグ

どのエンティティにも柔軟にラベルを付けられる仕組み。特定業界向けモジュールが「工事番号」「ロット」「サブスクリプションプラン」等を追加してもスキーマを壊さない。

```sql
CREATE TABLE tags (
    tag_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tag_category VARCHAR(50) NOT NULL,   -- 'project', 'department', 'client'
    tag_value    VARCHAR(200) NOT NULL,
    metadata     JSONB DEFAULT '{}',
    UNIQUE (tag_category, tag_value)
);

CREATE TABLE entity_tags (
    entity_tag_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_table  VARCHAR(50) NOT NULL,  -- 'journals', 'journal_lines', 'documents'
    entity_id     UUID NOT NULL,
    tag_id        UUID NOT NULL REFERENCES tags(tag_id),
    UNIQUE (entity_table, entity_id, tag_id)
);

CREATE INDEX idx_entity_tags_entity
    ON entity_tags(entity_table, entity_id);
```

### 3.2 将来拡張テーブル（Phase 3以降）

MVPでは作らないが、設計上の拡張ポイントとして定義しておく。

#### (8) `companies` — 会社（マルチテナント／連結の最小単位）

```sql
CREATE TABLE companies (
    company_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_code      VARCHAR(20) NOT NULL UNIQUE,
    company_name      VARCHAR(200) NOT NULL,
    parent_company_id UUID REFERENCES companies(company_id),  -- グループ構造
    base_currency     VARCHAR(3) NOT NULL DEFAULT 'JPY'
                      REFERENCES currencies(currency_code),
    metadata          JSONB DEFAULT '{}',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### (9) `books` — 帳簿体系（日本基準・IFRS・税務帳簿の並行運用）

```sql
CREATE TABLE books (
    book_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(company_id),
    book_code  VARCHAR(20) NOT NULL,
    book_name  VARCHAR(200) NOT NULL,
    standard   VARCHAR(50) NOT NULL,  -- 'jp_gaap', 'ifrs', 'tax', 'us_gaap'
    metadata   JSONB DEFAULT '{}',
    UNIQUE (company_id, book_code)
);
-- journals に company_id, book_id を紐付けることで「どの会社のどの帳簿か」を明示
```

#### (10) `divisions` — 部門・事業部

```sql
CREATE TABLE divisions (
    division_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id         UUID NOT NULL REFERENCES companies(company_id),
    division_code      VARCHAR(20) NOT NULL,
    division_name      VARCHAR(200) NOT NULL,
    parent_division_id UUID REFERENCES divisions(division_id),
    metadata           JSONB DEFAULT '{}',
    UNIQUE (company_id, division_code)
);
-- journal_lines に division_id を持たせるか、dimensions 経由で紐付け
```

#### (11) `fiscal_periods` — 会計期間管理

```sql
CREATE TABLE fiscal_periods (
    period_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id  UUID REFERENCES companies(company_id),
    period_code VARCHAR(7) NOT NULL,  -- 'YYYY-MM'
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'open'
                CHECK (status IN ('open', 'closed', 'locked')),
    closed_at   TIMESTAMPTZ,
    closed_by   VARCHAR(200),
    UNIQUE (company_id, period_code)
);
```

#### (12) `balances` — 残高サマリ（高速集計用）

```sql
CREATE TABLE balances (
    balance_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id  UUID REFERENCES companies(company_id),
    book_id     UUID REFERENCES books(book_id),
    period_id   UUID REFERENCES fiscal_periods(period_id),
    account_id  UUID NOT NULL REFERENCES accounts(account_id),
    division_id UUID REFERENCES divisions(division_id),
    debit_total NUMERIC(18,2) NOT NULL DEFAULT 0,  -- SUM(amount) WHERE amount > 0
    credit_total NUMERIC(18,2) NOT NULL DEFAULT 0, -- SUM(ABS(amount)) WHERE amount < 0
    balance     NUMERIC(18,2) NOT NULL DEFAULT 0,  -- SUM(amount)
    currency    VARCHAR(3) NOT NULL DEFAULT 'JPY',
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- AIやBIが高速に集計できるようにする
```

#### (13) `dimensions` / `dimension_links` — 汎用次元

コストセンター、プロジェクト、商品、工事番号などを統一的に表現。スキーマ変更なしで新しい切り口を追加可能。

```sql
CREATE TABLE dimensions (
    dimension_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dimension_type VARCHAR(50) NOT NULL,  -- 'cost_center', 'project', 'product', 'job_code'
    dimension_code VARCHAR(50) NOT NULL,
    dimension_name VARCHAR(200) NOT NULL,
    metadata       JSONB DEFAULT '{}',
    UNIQUE (dimension_type, dimension_code)
);

CREATE TABLE dimension_links (
    link_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_table VARCHAR(50) NOT NULL,
    entity_id    UUID NOT NULL,
    dimension_id UUID NOT NULL REFERENCES dimensions(dimension_id),
    UNIQUE (entity_table, entity_id, dimension_id)
);
```

#### (14) インタカンパニー・連結用リンク

```sql
-- グループ内取引の2社の仕訳の対応付け
CREATE TABLE intercompany_links (
    link_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_id_a     UUID NOT NULL REFERENCES journals(journal_id),
    company_id_a     UUID NOT NULL REFERENCES companies(company_id),
    journal_id_b     UUID NOT NULL REFERENCES journals(journal_id),
    company_id_b     UUID NOT NULL REFERENCES companies(company_id),
    status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'matched', 'disputed')),
    metadata         JSONB DEFAULT '{}',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 連結モジュールが生成する消去／調整仕訳
CREATE TABLE consolidation_entries (
    entry_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_id     UUID NOT NULL REFERENCES journals(journal_id),
    consolidation_type VARCHAR(50) NOT NULL,
        -- 'elimination', 'currency_translation', 'goodwill_amortization'
    source_link_id UUID REFERENCES intercompany_links(link_id),
    metadata       JSONB DEFAULT '{}',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 3.3 テーブル全体マップ

```
MVP (Phase 1)                      将来拡張 (Phase 3+)
─────────────                      ────────────────────
accounts ◄──────────────────────── companies
journals ──── journal_lines        books
tax_classes                        divisions
currencies ── currency_rates       fiscal_periods
documents                          balances
ai_annotations                     dimensions ── dimension_links
users ── audit_logs                intercompany_links
tags ── entity_tags                consolidation_entries
```

---

## 4. AIフレンドリーなインターフェース

### 4.1 フラットビュー（AI用読み取り専用）

RDBの正規化構造はそのままだとLLMには扱いにくいので、**「AI用の読み取り専用ビュー」**を用意する。

```sql
CREATE VIEW v_flat_transactions AS
SELECT
    j.journal_id,
    j.journal_date,
    j.description,
    j.source_type,
    j.status,
    j.created_by,
    j.fiscal_period,
    (SELECT SUM(CASE WHEN jl.amount > 0 THEN jl.amount ELSE 0 END) FROM journal_lines jl WHERE jl.journal_id = j.journal_id) AS total_debit,
    (SELECT SUM(CASE WHEN jl.amount < 0 THEN ABS(jl.amount) ELSE 0 END) FROM journal_lines jl WHERE jl.journal_id = j.journal_id) AS total_credit,
    (
        SELECT jsonb_agg(jsonb_build_object(
            'account_code', a.account_code,
            'account_name', a.account_name,
            'account_type', a.account_type,
            'amount', jl.amount,
            'currency', jl.currency,
            'tax_code', tc.tax_code,
            'description', jl.description,
            'tags', jl.tags,
            'ai_suggested', jl.ai_suggested,
            'ai_confidence', jl.ai_confidence
        ) ORDER BY jl.line_no)
        FROM journal_lines jl
        JOIN accounts a ON a.account_id = jl.account_id
        LEFT JOIN tax_classes tc ON tc.tax_class_id = jl.tax_class_id
        WHERE jl.journal_id = j.journal_id
    ) AS lines,
    d.file_type AS source_document_type,
    LEFT(d.raw_text, 500) AS source_document_text_summary,
    j.metadata
FROM journals j
LEFT JOIN documents d ON d.document_id = j.source_id;
```

これをJSONとしてLLMに渡すと、JOIN地獄なしに「取引の意味」を理解させやすい。

### 4.2 機密制御ビュー

機密情報（口座番号・個人住所など）は別テーブルに分離し、AIに見せてよいカラムだけを含むビューを提供する。

```sql
CREATE VIEW v_ai_safe_transactions AS
SELECT
    journal_id,
    journal_date,
    description,
    source_type,
    status,
    fiscal_period,
    total_debit,
    total_credit,
    lines,
    -- metadata から sensitive キーを除外
    metadata - '{bank_account,personal_info,ssn}'::text[] AS safe_metadata
FROM v_flat_transactions;
```

AIクライアントにはこのビューだけを読み取り権限付与する。

### 4.3 AIの説明可能性

`ai_annotations` テーブルにモデル名・タスク種別・入力要約・推論結果（JSON）・信頼度・作成日時をすべて残すことで：

- 「なぜこの勘定科目／税区分になったのか？」
- 「モデルを変えたら結果はどう変わるか？」

を後から検証できる。

---

## 5. API設計

### 5.1 コアAPI（REST）

すべてのエンドポイントは `/api/v1/` プレフィクス。

#### 仕訳（Journals）

| メソッド | パス | 説明 |
|----------|------|------|
| `POST`   | `/journals` | 仕訳登録（貸借一致チェック付き） |
| `GET`    | `/journals` | 仕訳一覧（フィルタ・ページネーション対応） |
| `GET`    | `/journals/:id` | 仕訳詳細（行含む） |
| `PUT`    | `/journals/:id` | 仕訳更新（draft のみ） |
| `POST`   | `/journals/:id/confirm` | 仕訳確定 |
| `POST`   | `/journals/:id/reverse` | 逆仕訳生成 |

#### 勘定科目（Accounts）

| メソッド | パス | 説明 |
|----------|------|------|
| `GET`    | `/accounts` | 科目一覧（階層取得対応） |
| `POST`   | `/accounts` | 科目追加 |
| `GET`    | `/accounts/:id` | 科目詳細 |
| `PUT`    | `/accounts/:id` | 科目更新 |

#### 残高・レポート（Balances & Reports）

| メソッド | パス | 説明 |
|----------|------|------|
| `GET`    | `/balances` | 勘定残高照会（期間・科目フィルタ） |
| `GET`    | `/reports/trial-balance` | 試算表 |
| `GET`    | `/reports/profit-loss` | 損益計算書 |
| `GET`    | `/reports/balance-sheet` | 貸借対照表 |
| `GET`    | `/reports/general-ledger` | 総勘定元帳 |

#### AI用エンドポイント

| メソッド | パス | 説明 |
|----------|------|------|
| `GET`    | `/ai/flat-transactions` | フラットビューJSON |
| `GET`    | `/ai/account-dictionary` | AI向け科目辞書（説明・使用例付き） |
| `GET`    | `/ai/tax-classes` | AI向け税区分一覧 |
| `POST`   | `/ai/suggest-journal` | 仕訳案の提案（ドキュメントID指定） |

#### LLMコンテキスト最適化API [MVP]

> **競合分析からの示唆**: Puzzle/DigitsはAI最適化APIを閉鎖的に内部実装。当社はオープンに公開することで差別化。

| メソッド | パス | 説明 |
|----------|------|------|
| `GET`    | `/ai/llm-view` | LLMコンテキストウィンドウ最適化ビュー |

`/ai/llm-view` は `/ai/flat-transactions` のLLM特化版で、以下の最適化を行う：

- **トークン効率化**: フィールド名の短縮、不要メタデータの除外
- **意図メタデータ**: `transaction_intent`（購入/売上/給与/税金等）フィールド追加
- **コンテキスト圧縮**: `?summary=true` で集計済みサマリを返却（大量仕訳時）
- **期間フィルタ**: `?from=YYYY-MM-DD&to=YYYY-MM-DD&limit=100`

#### ドキュメント・マスタ

| メソッド | パス | 説明 |
|----------|------|------|
| `POST`   | `/documents` | 証憑アップロード |
| `GET`    | `/documents/:id` | 証憑詳細 |
| `GET`    | `/tax-classes` | 税区分一覧 |
| `GET`    | `/currencies` | 通貨一覧 |
| `GET`    | `/currency-rates` | 為替レート照会 |

### 5.2 仕訳登録リクエスト例

```json
{
  "journal_date": "2025-02-07",
  "description": "事務用品購入（Amazon）",
  "source_type": "plugin:bank-import",
  "source_id": "doc_abc123",
  "lines": [
    {
      "account_code": "7100",
      "amount": 5500,
      "currency": "JPY",
      "tax_class": "tax_10",
      "description": "事務用品費",
      "ai_suggested": true,
      "ai_confidence": 0.92
    },
    {
      "account_code": "1100",
      "amount": -5500,
      "currency": "JPY",
      "description": "普通預金",
      "ai_suggested": true,
      "ai_confidence": 0.92
    }
  ],
  "metadata": {
    "vendor": "Amazon.co.jp",
    "order_id": "503-1234567-8901234"
  }
}
```

### 5.3 レスポンス形式

すべてのレスポンスは統一的なエンベロープで返す。

成功時：
```json
{
  "ok": true,
  "data": { "..." },
  "meta": {
    "page": 1,
    "per_page": 50,
    "total": 238
  }
}
```

エラー時：
```json
{
  "ok": false,
  "error": {
    "code": "JOURNAL_IMBALANCED",
    "message": "仕訳の合計がゼロではありません（SUM(amount)=500）",
    "details": {
      "sum_amount": 500
    }
  }
}
```

---

## 6. モジュールインターフェースとイベント連携

### 6.1 エコシステム コンポーネント一覧

会計カーネルを中心に、以下の13コンポーネントが外付けモジュールとして接続する。
すべてのコンポーネントは §6.2 の4ルールに従い、結果を仕訳としてカーネルに送る。

```
                          ┌──────────────┐
                          │  会計カーネル  │  ← Phase 1 (MVP)
                          │  (仕訳/元帳)  │
                          └──────┬───────┘
                                 │ POST /journals
        ┌────────────┬───────────┼───────────┬────────────┐
        │            │           │           │            │
   ┌────▼────┐ ┌─────▼────┐ ┌───▼────┐ ┌───▼─────┐ ┌───▼────┐
   │購買/調達 │ │販売/収益 │ │人事/労務│ │財務/報告 │ │共通基盤 │
   └────┬────┘ └────┬─────┘ └───┬────┘ └───┬─────┘ └───┬────┘
        │           │           │           │           │
   ・発注        ・見積書     ・給与計算   ・財務諸表   ・銀行連携
   ・経費精算    ・受注       ・労務管理   ・連結財務諸表・ワークフロー
                 ・請求管理               ・税務申告   ・帳票作成
                                          ・分析       ・Web UI
```

#### A. 共通基盤コンポーネント

| # | コンポーネント | 概要 | カーネルとの関係 | フェーズ |
|---|---|---|---|---|
| C-01 | **Web UI** | React SPA。仕訳入力・科目管理・レポート閲覧・ダッシュボード | APIクライアント（読み書き） | **Phase 1** |
| C-02 | **銀行連携** | 銀行・カード入出金明細の自動取込→仕訳化。入金消込・支払消込の起点 | 仕訳生成（`source_type: plugin:bank-import`） | Phase 2 |
| C-03 | **ワークフロー** | 承認フローエンジン。経費承認・仕訳承認・発注承認など複数モジュールが利用 | 仕訳なし（承認状態の管理） | Phase 2 |
| C-04 | **帳票作成** | PDF/Excel出力エンジン。請求書・見積書・給与明細・財務諸表等の帳票生成 | 仕訳なし（カーネル+各モジュールのデータを読み取り） | Phase 2 |

#### B. 販売/収益コンポーネント

| # | コンポーネント | 概要 | カーネルとの関係 | フェーズ |
|---|---|---|---|---|
| C-05 | **見積書** | 見積書の作成・管理・承認。受注の前段階 | 仕訳なし（受注への変換時にデータ連携） | Phase 2 |
| C-06 | **受注** | 受注管理。見積書→受注→請求の商流管理 | 仕訳なし（請求管理への連携が主） | Phase 2 |
| C-07 | **請求管理** | 請求書発行・入金消込・売掛管理 | 仕訳生成（売掛金 / 売上高、預金 / 売掛金） | Phase 2 |

#### C. 購買/調達コンポーネント

| # | コンポーネント | 概要 | カーネルとの関係 | フェーズ |
|---|---|---|---|---|
| C-08 | **発注** | 発注管理。発注→検収→買掛計上 | 仕訳生成（仕入高 / 買掛金） | Phase 2 |
| C-09 | **経費精算** | 従業員立替経費の申請・承認・精算 | 仕訳生成（各費用科目 / 未払金） | Phase 2 |

#### D. 人事/労務コンポーネント

| # | コンポーネント | 概要 | カーネルとの関係 | フェーズ |
|---|---|---|---|---|
| C-10 | **労務管理** | 従業員マスタ・勤怠・社会保険管理。給与計算の前段階 | 仕訳なし（給与計算への入力データ） | Phase 3 |
| C-11 | **給与計算** | 給与計算→源泉徴収→社保→仕訳 | 仕訳生成（給与 / 預り金+未払金） | Phase 3 |

#### E. 財務/報告コンポーネント

| # | コンポーネント | 概要 | カーネルとの関係 | フェーズ |
|---|---|---|---|---|
| C-12 | **財務諸表作成** | BS・PL・CF・株主資本等変動計算書の正式な財務諸表を生成 | 仕訳なし（カーネルの残高データから生成） | Phase 2 |
| C-13 | **連結財務諸表** | グループ会社の消去仕訳・通貨換算・連結調整 | 仕訳生成（消去仕訳、為替換算差額） | Phase 3 |
| C-14 | **税務申告** | 消費税・法人税の申告データ生成、e-Tax/eLTAX連携 | 仕訳なし（申告データ出力） | Phase 3 |
| C-15 | **分析** | 自然言語レポート・予算vs実績・KPIダッシュボード・キャッシュフロー予測 | 仕訳なし（読み取り専用） | Phase 2 |

#### コンポーネント間データフロー

```
見積書(C-05) ──→ 受注(C-06) ──→ 請求管理(C-07) ──→ 銀行連携(C-02)入金消込
                                                          │
発注(C-08) ──────────────────────────────────────→ 銀行連携(C-02)支払消込
                                                          │
労務管理(C-10) ──→ 給与計算(C-11) ──────────────→ 銀行連携(C-02)給与振込
                                                          │
経費精算(C-09) ──→ ワークフロー(C-03)承認 ────→ 銀行連携(C-02)精算振込
                                                          │
                          全コンポーネント ────────────────┤
                                                          ▼
                                                  ┌──────────────┐
                                                  │  会計カーネル  │
                                                  └──────┬───────┘
                                                         │
                                            ┌────────────┼────────────┐
                                            ▼            ▼            ▼
                                     財務諸表(C-12)  分析(C-15)  帳票作成(C-04)
                                            │
                                     ┌──────┴──────┐
                                     ▼              ▼
                               連結財務諸表(C-13) 税務申告(C-14)
```

### 6.2 モジュールが守るべき4つのルール

1. **会計カーネルのDBを直接読まない・書かない**
   - すべてAPI あるいはイベント経由でやり取り
   - DBレベルはカーネルの「聖域」

2. **「結果としての仕訳」を必ず `POST /api/v1/journals` で送る**
   - どのような取引種類であっても、最終的には仕訳に還元
   - 連結や税務も同様：ロジックはモジュール、結果だけカーネル

3. **`source_type` と `source_id` を必ず設定**
   - `source_type` は `plugin:<module_name>` 形式
   - 「この仕訳はどのモジュール由来か」を100%トレース
   - 後でモジュールを入れ替える際や障害時のリカバリで必須

4. **将来の会社・帳簿・部門を正しく付与**
   - Phase 3以降、`company_id`, `book_id`, `division_id` を付与して送る
   - 連結・部門会計・M&A対応を容易にする

### 6.3 イベント連携パターン（Saga / Outbox）

分散トランザクション(XA)を避けつつ、会計の世界観（間違えたら仕訳で直す）と自然に整合するパターン。

```
┌────────────────────────┐     ┌──────────────────────┐
│  モジュール (例: 銀行)   │     │  会計カーネル          │
│                        │     │                      │
│  1. ローカルTx完了      │     │                      │
│  2. outbox に書込み     │     │                      │
│     (同一Tx内)         │     │                      │
│                        │     │                      │
│  3. ポーラー/CDC が     │     │                      │
│     outbox を読み取り   │     │                      │
│          │             │     │                      │
└──────────┼─────────────┘     │                      │
           │                    │                      │
           ▼                    │                      │
    ┌──────────────┐            │                      │
    │ メッセージキュー│            │                      │
    │ (Kafka/SQS)  │───────────▶│  POST /api/v1/journals│
    └──────────────┘            │                      │
                                │  失敗時 → 補償仕訳    │
                                │  (取消し仕訳で調整)    │
                                └──────────────────────┘
```

- 各モジュールは自分のDBでローカルトランザクションを完了させる
- 同一トランザクションで `outbox` テーブルにイベントを書き込む
- バックグラウンドでKafkaやSQSなどに配信
- 会計カーネルがイベントを購読し、仕訳を生成
- 失敗時は補償仕訳（取消し仕訳）で調整

### 6.4 プラグインインターフェース（TypeScript概念定義）

```typescript
interface AccountingPlugin {
  name: string;
  version: string;

  // プラグインが仕訳を生成する
  generateJournals(context: PluginContext): Promise<JournalEntry[]>;

  // プラグインがカーネルから呼ばれるWebhook
  onJournalCreated?(journal: Journal): Promise<void>;
  onJournalConfirmed?(journal: Journal): Promise<void>;
  onPeriodClosed?(period: FiscalPeriod): Promise<void>;
}
```

#### 6.4.1 プラグインSDKフレームワーク [MVP]

> **競合分析からの示唆**: freee/MF/弥生はAIプラグインAPIを持たない。Beancountも計画段階。当社が先行実装することで差別化の核となる。

プラグインのライフサイクルとコンテキスト定義：

```typescript
// プラグインライフサイクル
interface PluginLifecycle {
  // 登録・有効化・無効化・アンインストール
  register(manifest: PluginManifest): Promise<PluginRegistration>;
  activate(pluginId: string): Promise<void>;
  deactivate(pluginId: string): Promise<void>;
  uninstall(pluginId: string): Promise<void>;
}

// プラグインマニフェスト
interface PluginManifest {
  name: string;
  version: string;
  description: string;
  author: string;
  permissions: PluginPermission[];  // 'read:journals', 'write:journals', 'read:accounts', etc.
  hooks: PluginHook[];              // 'onJournalCreated', 'onJournalConfirmed', 'onPeriodClosed'
  configSchema?: JSONSchema;        // プラグイン固有の設定スキーマ
}

// プラグインコンテキスト（実行時に注入）
interface PluginContext {
  companyData: {
    accounts: AccountDictionary;     // 勘定科目辞書
    taxClasses: TaxClass[];          // 税区分マスタ
    currencies: Currency[];          // 通貨マスタ
  };
  recentJournals: FlatTransaction[]; // 直近の仕訳（分類参考用）
  config: Record<string, unknown>;   // プラグイン固有設定
  aiProvider: AIProvider;            // AIプロバイダへのアクセス
}

// AI処理プラグイン標準インターフェース
interface AIProcessingPlugin extends AccountingPlugin {
  processJournal(journal: JournalEntry, context: PluginContext): Promise<AIProcessResult>;
}

interface AIProcessResult {
  suggestedChanges?: Partial<JournalEntry>;
  annotations?: AIAnnotation[];
  confidence: number;
  reasoning: string;  // AI判断の説明（説明可能性）
}
```

**MVP組み込みプラグイン例（3つ）**:

| プラグイン | 機能 | AI手法 |
|-----------|------|--------|
| `auto-categorize` | 摘要テキストから勘定科目を自動推定 | Embeddings + 類似仕訳検索 |
| `anomaly-detect` | 過去データからの外れ値を検出・説明 | 統計+LLMハイブリッド |
| `split-suggest` | 自然言語入力→複合仕訳の自動分割 | LLM（給与→給与+社保+税金） |

---

## 7. AI設計

### 7.1 AIの3つの役割

| 役割 | 責務 | 入力 → 出力 | 入力ソース例 |
|------|------|-------------|-------------|
| **入力AI** | 証憑→構造化データ→仕訳案 | ドキュメント → `POST /journals` | レシート, 請求書, 通帳, カード明細, メール, チャットログ, 音声メモ |
| **分析AI** | 自然言語→集計→要約・説明 | 質問 → 回答+根拠 | `balances`, `v_flat_transactions` を参照 |
| **運用AI** | 異常検知・データ品質チェック | 帳簿データ → アラート | 「いつもと違う科目利用パターン」「連携エラー」「データ欠損」 |

### 7.2 AIプロバイダ抽象層

どのLLMを使うかはタスクごとに設定で差し替え可能。

```typescript
interface AIProvider {
  classify(input: ClassifyInput): Promise<ClassifyResult>;
  extract(input: ExtractInput): Promise<ExtractResult>;
  explain(input: ExplainInput): Promise<ExplainResult>;
  suggest(input: SuggestInput): Promise<SuggestResult>;
}

// 設定例 (config/ai.yaml)
// providers:
//   classify: { provider: "anthropic", model: "claude-sonnet-4-5-20250929" }
//   extract:  { provider: "openai", model: "gpt-4o" }
//   explain:  { provider: "ollama", model: "llama3" }
```

---

## 8. インフラとデプロイ

### 8.1 ローカル（MVP〜個人・小規模）

```yaml
# docker-compose.yml (概念)
services:
  ledger-api:      # 会計カーネル (Hono + Drizzle)
  ledger-db:       # PostgreSQL 16
  minio:           # S3互換ファイルストレージ（証憑保管）
  # ai-gateway:    # (任意) LLMクライアント
  # redis:         # (任意) キャッシュ
```

LLMは最初はクラウド（OpenAI/Claude等）前提だが、抽象レイヤを設けてローカルLLM（llama.cpp, vLLM）への切り替えも視野に入れる。

### 8.2 クラウド（中〜大規模・会計事務所・SaaS）

- Kubernetes + マネージドPostgreSQL（Cloud SQL / RDS等）
- オブジェクトストレージ（S3/GCS）に証憑保管
- メッセージキュー（Kafka/PubSub/SQS）でイベント配信
- 各モジュールは独立コンテナ（マイクロサービス）としてデプロイ
- マルチテナント対応：`companies`, `books`, `user_permissions` を活用

### 8.3 将来の複数DB統合（ScalarDB/MCP）

- 初期は「会計カーネルDB＋各モジュールDB」が分離していても、ACIDはそれぞれのDB内だけで確保
- 必要になったときに：
  - 会計カーネルのリポジトリ層裏側にScalarDBを差し込み
  - MCP ServerからAIが「複数DBを1つの論理空間として」クエリできるようにする
- **アプリケーションコードが直接DBにベタベタに依存しない**（必ずリポジトリ層経由）ことで、将来の差し替え余地を残す

### 8.4 技術選定（MVP）

| レイヤー | 技術 | 選定理由 |
|----------|------|----------|
| 言語 | TypeScript (Node.js) | 型安全 + エコシステムの広さ |
| APIフレームワーク | Hono | 軽量・高速・Edge対応可能 |
| ORM | Drizzle ORM | 型安全SQL・マイグレーション管理 |
| DB | PostgreSQL 16 | JSONB対応・信頼性・拡張性 |
| ファイルストレージ | MinIO | S3互換・セルフホスト可能 |
| コンテナ | Docker Compose | ローカル・本番共通 |
| AI抽象層 | Vercel AI SDK or 自作 | マルチプロバイダ対応 |
| テスト | Vitest | 高速・TypeScriptネイティブ |
| (将来)メッセージキュー | Kafka / SQS | イベント駆動連携 |

---

## 9. フェーズロードマップ

### Phase 1: MVP（単一会社・単一帳簿 + Web UI）

会計カーネルのDB・API・Web UIを構築し、単体で使える会計システムを完成させる。

#### 1a. 会計カーネル（バックエンド）

- [ ] PostgreSQLスキーマ作成（15テーブル + 4ビュー + トリガー）
  - `accounts`, `journals`, `journal_lines`
  - `tax_classes`, `currencies`, `currency_rates`
  - `documents`, `ai_annotations`
  - `users`, `api_keys`, `audit_logs`
  - `tags`, `entity_tags`
  - `plugins`, `refresh_tokens`
- [ ] REST API実装（全47エンドポイント）
  - 仕訳CRUD + confirm/reverse（貸借一致バリデーション）
  - 勘定科目CRUD + deactivate
  - 残高照会、試算表・PL・BS・元帳
  - 税区分・通貨・タグ・期間管理
- [ ] AI関連API
  - `v_flat_transactions` / `v_ai_safe_transactions` ビュー
  - AI仕訳提案（`POST /ai/suggest-journal`）
  - LLMコンテキスト最適化API（`GET /ai/llm-view`）
- [ ] AIプラグインSDK
  - プラグインライフサイクル管理API（CRUD + activate/deactivate）
  - 組み込みプラグイン3つ（auto-categorize, anomaly-detect, split-suggest）
- [ ] 認証・認可
  - JWT認証（RS256）+ API Key認証（併用）
  - RBAC 4ロール（admin / editor / viewer / ai_agent）
- [ ] インフラ
  - Docker Compose（API + PostgreSQL + MinIO）
  - シードデータ（勘定科目・通貨・税区分）
- [ ] テスト（Vitest: ユニット + API統合テスト）

#### 1b. Web UI（フロントエンド）

- [ ] React SPA（Next.js or Vite + React）
  - 仕訳一覧・仕訳入力・仕訳詳細
  - 勘定科目一覧・科目管理
  - 試算表・損益計算書・貸借対照表の閲覧
  - ダッシュボード（残高サマリ・直近仕訳）
  - ユーザー管理（admin向け）
  - ログイン（JWT認証）
- [ ] API クライアント自動生成（OpenAPI → TypeScript）

**Phase 1 で作らないもの**: 銀行連携, 請求管理, 経費精算, 受発注, 見積書, 給与計算, 労務管理, 連結会計, 税務申告

### Phase 2: 取引・業務コンポーネント

銀行連携を起点に、日常の商取引を支えるコンポーネントを追加する。

- [ ] **C-02: 銀行連携** — 入出金明細の自動取込→仕訳化、入金消込、支払消込
- [ ] **C-03: ワークフロー** — 承認フローエンジン（経費・仕訳・発注）
- [ ] **C-04: 帳票作成** — PDF/Excel出力エンジン（請求書・見積書・財務諸表）
- [ ] **C-05: 見積書** — 見積書の作成・管理・承認
- [ ] **C-06: 受注** — 受注管理、見積書→受注→請求の商流
- [ ] **C-07: 請求管理** — 請求書発行・入金消込・売掛管理
- [ ] **C-08: 発注** — 発注管理、発注→検収→買掛計上
- [ ] **C-09: 経費精算** — 従業員立替経費の申請・承認・精算
- [ ] **C-12: 財務諸表作成** — BS・PL・CF・株主資本等変動計算書
- [ ] **C-15: 分析** — 自然言語レポート・予算vs実績・KPIダッシュボード
- [ ] イベントバス導入（outbox + メッセージキュー）
- [ ] MCP Server（Claude等から直接操作）

### Phase 3: 人事・連結・税務コンポーネント

複数法人・グループ管理、人事労務、税務申告に対応する。

- [ ] **C-10: 労務管理** — 従業員マスタ・勤怠・社会保険管理
- [ ] **C-11: 給与計算** — 給与計算→源泉徴収→社保→仕訳
- [ ] **C-13: 連結財務諸表** — 消去仕訳・通貨換算・連結調整
- [ ] **C-14: 税務申告** — 消費税・法人税の申告データ生成、e-Tax/eLTAX連携
- [ ] `companies`, `books`, `divisions` テーブル追加
- [ ] `fiscal_periods`, `balances` テーブル追加
- [ ] `intercompany_links`, `consolidation_entries` テーブル追加
- [ ] 部門別損益・プロジェクト別損益
- [ ] マルチテナント対応

### Phase 4: スケーリングと高度統合

- [ ] 負荷増大に応じたDBスケールアウト（パーティション・シャーディング）
- [ ] ScalarDB＋MCP導入（AI視点での「1つのデータ空間」）
- [ ] Kubernetes本番運用
- [ ] GraphQL API
- [ ] プラグインマーケットプレイス

---

## 10. ディレクトリ構成（予定）

```
/
├── docker-compose.yml
├── package.json                     # ルート（npm workspaces）
├── tsconfig.base.json               # 共通TypeScript設定
├── .env.example
│
├── packages/
│   ├── core/                        # 会計カーネル [Phase 1]
│   │   ├── src/
│   │   │   ├── index.ts             # APIエントリポイント
│   │   │   ├── db/
│   │   │   │   ├── schema.ts        # Drizzle スキーマ定義
│   │   │   │   ├── views.ts         # AI用ビュー定義
│   │   │   │   ├── triggers.ts      # トリガー・関数
│   │   │   │   ├── seed.ts          # 初期データ
│   │   │   │   └── migrations/      # マイグレーション (0001〜0024)
│   │   │   ├── api/
│   │   │   │   ├── routes/          # Hono ルート定義
│   │   │   │   └── middleware/      # 認証・RBAC・バリデーション・監査
│   │   │   ├── services/            # ビジネスロジック
│   │   │   ├── repositories/        # DB アクセス層
│   │   │   ├── validators/          # Zod スキーマ
│   │   │   └── types/               # 型定義
│   │   ├── tests/
│   │   │   ├── unit/
│   │   │   ├── integration/
│   │   │   └── fixtures/
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   ├── web/                         # Web UI [Phase 1]
│   │   ├── src/
│   │   │   ├── app/                 # ページ・レイアウト
│   │   │   ├── components/          # UIコンポーネント
│   │   │   ├── hooks/               # カスタムフック
│   │   │   ├── lib/                 # APIクライアント・ユーティリティ
│   │   │   └── types/               # 型定義
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── modules/                     # 外付けコンポーネント [Phase 2〜]
│       ├── bank-import/             # C-02: 銀行連携
│       ├── workflow/                # C-03: ワークフロー
│       ├── report-gen/              # C-04: 帳票作成
│       ├── quotation/               # C-05: 見積書
│       ├── sales-order/             # C-06: 受注
│       ├── invoicing/               # C-07: 請求管理
│       ├── purchase-order/          # C-08: 発注
│       ├── expense/                 # C-09: 経費精算
│       ├── hr/                      # C-10: 労務管理
│       ├── payroll/                 # C-11: 給与計算
│       ├── financial-statements/    # C-12: 財務諸表作成
│       ├── consolidation/           # C-13: 連結財務諸表
│       ├── tax-filing/              # C-14: 税務申告
│       └── analytics/               # C-15: 分析
│
├── config/
│   └── ai.yaml                      # AIプロバイダ設定
├── docs/                            # 設計ドキュメント
├── scripts/                         # 運用スクリプト
└── README.md
```

---

## 11. コンポーネント詳細仕様（将来）

各コンポーネントの責務・インターフェース・データモデルの概要。詳細設計は各フェーズ着手時に策定する。

### 11.1 共通基盤コンポーネント

#### C-02: 銀行連携 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 銀行・カード入出金明細の自動取込、仕訳化、入金/支払消込 |
| 入力 | 銀行API（Open Banking）、CSVインポート、カードAPI |
| 出力 | `POST /journals`（`source_type: plugin:bank-import`） |
| 自前DB | `bank_accounts`, `bank_transactions`, `bank_rules`（仕訳ルール） |
| 依存 | カーネル（科目マスタ参照、仕訳登録）、AI（科目推定） |

#### C-03: ワークフロー [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 承認フローの定義・実行・履歴管理。複数モジュールから利用される横断基盤 |
| 利用元 | 経費精算（承認）、仕訳（確定承認）、発注（承認）、見積書（承認） |
| 自前DB | `workflow_definitions`, `workflow_instances`, `workflow_steps` |
| 特徴 | 条件分岐（金額・部門・科目による承認者変更）、代理承認、エスカレーション |

#### C-04: 帳票作成 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | PDF/Excel/CSV出力エンジン。テンプレートベースの帳票生成 |
| 対象帳票 | 請求書、見積書、納品書、給与明細、源泉徴収票、財務諸表、試算表 |
| 入力 | カーネル + 各モジュールのデータをAPI経由で取得 |
| 出力 | PDF/Excel → MinIOに保存、ダウンロードURL返却 |

### 11.2 販売/収益コンポーネント

#### C-05: 見積書 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 見積書の作成・版管理・承認・PDF出力。受注の前段階 |
| 自前DB | `quotations`, `quotation_lines`, `quotation_versions` |
| 仕訳 | なし（受注への変換時にデータ連携） |
| 連携 | → 受注(C-06)へ変換、帳票作成(C-04)でPDF出力 |

#### C-06: 受注 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 受注管理。見積書→受注→請求→入金の商流トラッキング |
| 自前DB | `sales_orders`, `sales_order_lines`, `delivery_notes` |
| 仕訳 | なし（請求管理への連携が主） |
| 連携 | 見積書(C-05) → **受注** → 請求管理(C-07) |

#### C-07: 請求管理 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 請求書発行・入金消込・売掛管理・滞留債権管理 |
| 自前DB | `invoices`, `invoice_lines`, `receivables`, `payment_matches` |
| 仕訳 | 売掛金 / 売上高（発行時）、預金 / 売掛金（入金消込時） |
| 連携 | 受注(C-06) → **請求管理** → 銀行連携(C-02)入金消込、帳票作成(C-04) |

### 11.3 購買/調達コンポーネント

#### C-08: 発注 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 発注管理。発注→検収→買掛計上 |
| 自前DB | `purchase_orders`, `purchase_order_lines`, `goods_receipts` |
| 仕訳 | 仕入高 / 買掛金（検収時）、買掛金 / 預金（支払時） |
| 連携 | ワークフロー(C-03)承認 → **発注** → 銀行連携(C-02)支払 |

#### C-09: 経費精算 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 従業員の立替経費申請・承認・精算。レシートOCR連携 |
| 自前DB | `expense_reports`, `expense_lines`, `expense_policies` |
| 仕訳 | 各費用科目 / 未払金（承認時）、未払金 / 預金（精算時） |
| 連携 | ワークフロー(C-03)承認 → **経費精算** → 銀行連携(C-02)振込 |

### 11.4 人事/労務コンポーネント

#### C-10: 労務管理 [Phase 3]

| 項目 | 内容 |
|------|------|
| 責務 | 従業員マスタ・勤怠管理・社会保険・雇用保険管理 |
| 自前DB | `employees`, `attendance`, `insurance_enrollments` |
| 仕訳 | なし（給与計算への入力データ提供） |
| 連携 | **労務管理** → 給与計算(C-11) |

#### C-11: 給与計算 [Phase 3]

| 項目 | 内容 |
|------|------|
| 責務 | 給与計算・源泉徴収・社会保険料・住民税の算出と仕訳化 |
| 自前DB | `payroll_runs`, `payroll_details`, `tax_withholdings` |
| 仕訳 | 給与手当 / 預り金（源泉・社保・住民税）+ 未払費用（差引支給額） |
| 連携 | 労務管理(C-10) → **給与計算** → 銀行連携(C-02)振込、帳票作成(C-04)給与明細 |

### 11.5 財務/報告コンポーネント

#### C-12: 財務諸表作成 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 正式な財務諸表（BS・PL・CF・株主資本等変動計算書）の生成 |
| 入力 | カーネルの残高データ・ビュー（読み取り専用） |
| 出力 | 構造化データ → 帳票作成(C-04)でPDF/Excel |
| 特徴 | 日本GAAP準拠の勘定式/報告式、注記テンプレート |

#### C-13: 連結財務諸表 [Phase 3]

| 項目 | 内容 |
|------|------|
| 責務 | グループ会社の消去仕訳・通貨換算・連結調整 |
| 自前DB | `consolidation_groups`, `elimination_rules`, `fx_translation_rates` |
| 仕訳 | 消去仕訳、為替換算差額（`source_type: plugin:consolidation`） |
| 前提 | Phase 3 の `companies`, `intercompany_links` テーブルが必要 |

#### C-14: 税務申告 [Phase 3]

| 項目 | 内容 |
|------|------|
| 責務 | 消費税・法人税の申告データ生成、e-Tax/eLTAX連携 |
| 入力 | カーネル残高 + 税区分集計 + 給与計算データ |
| 出力 | 申告書XML（e-Tax形式）、申告データCSV |
| 対応申告 | 消費税（一般・簡易）、法人税、地方税、償却資産 |

#### C-15: 分析 [Phase 2]

| 項目 | 内容 |
|------|------|
| 責務 | 自然言語レポート・予算vs実績・KPIダッシュボード・CF予測 |
| 入力 | カーネル全データ（読み取り専用）+ 各モジュールデータ |
| 特徴 | AI（LLM）による自然言語での質問応答、異常検知、トレンド分析 |
| 連携 | 分析AI + `v_ai_safe_transactions` ビュー |

### 11.6 将来の基盤拡張

| 拡張 | 形態 | フェーズ | 概要 |
|------|------|---------|------|
| イベントバス | インフラ | 2 | 仕訳確定時のWebhook/キュー通知（outbox + Kafka/SQS） |
| MCP Server | 外部モジュール | 2 | Claude等から直接操作 |
| GraphQL API | コア拡張 | 4 | 柔軟なクエリ対応 |
| ScalarDB統合 | インフラ | 4 | 複数DBを1論理空間として統合 |
| プラグインマーケットプレイス | プラットフォーム | 4 | サードパーティプラグインの配布基盤 |

---

## 12. 競争分析とポジショニング

> 詳細は `06_competitive_analysis.md` を参照

### 12.1 差別化の3軸

1. **AI-First設計**: AIを後付けではなく、アーキテクチャの核に組み込む（freee/MF/弥生との差別化）
2. **完全OSS・セルフホスト**: データ主権の完全確保（Puzzle/Digits/Vic.aiとの差別化）
3. **プラグインエコシステム**: 業種・業務特化AIを誰でも開発・共有可能（Beancount/ERPNextとの差別化）

### 12.2 主要競合との位置関係

| 競合カテゴリ | 代表例 | 当社の優位性 | 当社の劣位性 |
|------------|--------|-----------|-----------|
| 日本クラウド会計 | freee, MF, 弥生 | AI-First・データ主権・拡張性 | UI成熟度・周辺モジュール・サポート |
| OSS会計 | Beancount, ERPNext | AI-First・日本GAAP・TypeScript・マルチユーザー | コミュニティ規模・実績 |
| AI-first海外 | Puzzle, Digits | OSS・セルフホスト・日本対応・コスト | AI精度（初期）・市場認知 |

### 12.3 パリティ vs 差別化の原則

Phase 1では「**パリティの70% + 差別化の100%**」を目指す。全機能実装ではなく、差別化の核（AI Plugin SDK, LLM-optimized API, Self-host）を完成させることが最優先。

---

## 変更履歴

| バージョン | 日付 | 変更内容 |
|-----------|------|----------|
| 0.1.0 | 2025-02-07 | 初回ドラフト作成 |
| 0.2.0 | 2025-02-07 | API設計・スキーマSQL・技術選定・MVP定義・ディレクトリ構成を追加 |
| 0.3.0 | 2025-02-07 | エコシステム/PFへのビジョン拡張、4レイヤアーキテクチャ、会社/帳簿/部門/次元/残高/連結テーブル、モジュール4ルール、Saga/Outboxイベントパターン、4フェーズロードマップ、インフラ展望（ローカル→クラウド→ScalarDB）を統合 |
| 0.4.0 | 2026-02-08 | 競合分析に基づく機能追加: AIプラグインSDK仕様、LLM最適化API、RBAC追加、競争ポジショニングセクション |
| 0.5.0 | 2026-02-08 | エコシステム全体設計: 13コンポーネント定義（C-02〜C-15）、Web UIをPhase 1に移動、Phase 1.5廃止、フェーズロードマップ再構成、コンポーネント間データフロー図、各コンポーネント詳細仕様 |
| 0.6.0 | 2026-02-08 | 符号付き金額モデルへの移行: journal_linesのdebit/creditをamount(正=借方,負=貸方)+line_noに変更、accountsにnormal_balance追加、ビュー・JSON例をamount方式に更新、SUM(amount)=0による貸借一致制約 |
