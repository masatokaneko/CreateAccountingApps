# データベース詳細設計書

> コンセプト（00）で定義したスキーマを、MVPの実装に必要な詳細レベルまで具体化する。
> インデックス設計・制約・トリガー・マイグレーション戦略を含む。
> **MVPスコープ（Phase 1）と将来スコープ（Phase 2以降）を明確に分離する。**

**バージョン**: 0.4.0
**最終更新**: 2026-02-07
**ステータス**: ドラフト
**関連ドキュメント**:
- [00_system_concept.md](./00_system_concept.md) — システム全体コンセプト（スキーマ原案）
- [03_functional_requirements.md](./03_functional_requirements.md) — 機能要件定義書（API仕様）
- [04_system_requirements.md](./04_system_requirements.md) — システム要件定義書

---

## 0. 凡例

| 記号 | 意味 |
|------|------|
| **PK** | 主キー |
| **FK** | 外部キー |
| **UQ** | ユニーク制約 |
| **NN** | NOT NULL |
| **DF** | デフォルト値 |
| **CK** | CHECK制約 |
| **IDX** | インデックス |
| **[MVP]** | Phase 1 で作成 |
| **[P3]** | Phase 3 で追加 |

---

## 1. ER図（MVP）

```
┌──────────────┐       ┌──────────────────┐
│   users      │       │   audit_logs     │
│──────────────│       │──────────────────│
│ PK user_id   │──────▶│ FK user_id       │
│    username   │       │    action        │
│    email      │       │    target_table  │
│    role       │       │    target_id     │
│    is_active  │       │    old_values    │
│    metadata   │       │    new_values    │
│    created_at │       │    ip_address    │
│    password_h.│       │    created_at    │
└──────────────┘       └──────────────────┘

┌──────────────┐           ┌─────────────────┐
│  accounts    │           │  tax_classes     │
│──────────────│           │─────────────────│
│ PK account_id│◀──┐      │ PK tax_class_id │◀──┐
│ UQ acct_code │   │      │ UQ tax_code     │   │
│    acct_name │   │      │    tax_name     │   │
│    acct_type │   │      │    rate         │   │
│    normal_bal.│   │      │    is_active    │   │
│ FK parent_a..│──┘│      │    metadata     │   │
│    is_active │   │      └─────────────────┘   │
│    metadata  │   │                             │
│    created_at│   │                             │
│    updated_at│   │                             │
└──────────────┘   │                             │
                   │                             │
┌──────────────┐   │      ┌─────────────────┐   │
│  journals    │   │      │ journal_lines   │   │
│──────────────│   │      │─────────────────│   │
│ PK journal_id│◀──┼──────│ FK journal_id   │   │
│    j_date    │   │      │ PK line_id      │   │
│    descript. │   │      │ FK account_id   │───┘
│    source_ty.│   │      │    line_no      │
│ FK source_id │───┼──┐   │    amount       │
│    status    │   │  │   │    currency     │
│    f_period  │   │  │   │    amt_in_curr  │
│    created_by│   │  │   │ FK tax_class_id │───┘
│    metadata  │   │  │   │    description  │
│    created_at│   │  │   │    tags         │
│    updated_at│   │  │   │    ai_suggested │
└──────────────┘   │  │   │    ai_confid.   │
                   │  │   │    metadata     │
                   │  │   │    created_at   │
                   │  │   └─────────────────┘
                   │  │
┌──────────────┐   │  │   ┌─────────────────┐
│  documents   │◀──┘──┘   │ ai_annotations  │
│──────────────│          │─────────────────│
│ PK doc_id    │          │ PK annotation_id│
│    file_url  │          │    target_table │
│    file_type │          │    target_id    │
│    raw_text  │          │    model_name   │
│    source    │          │    task_type    │
│    status    │          │    input_summ.  │
│    file_hash │          │    output_json  │
│    file_size │          │    confidence   │
│    metadata  │          │    processing_ms│
│    created_at│          │    created_at   │
└──────────────┘          └─────────────────┘

┌──────────────┐       ┌──────────────────┐
│  currencies  │       │  currency_rates  │
│──────────────│       │──────────────────│
│ PK curr_code │◀──────│ FK base_currency │
│    curr_name │  ◀────│ FK tgt_currency  │
│    decimals  │       │ PK rate_id       │
│    is_active │       │    rate          │
│              │       │    rate_date     │
│              │       │    source        │
└──────────────┘       └──────────────────┘

┌──────────────┐       ┌──────────────────┐
│   tags       │       │  entity_tags     │
│──────────────│       │──────────────────│
│ PK tag_id    │◀──────│ FK tag_id        │
│ UQ category  │       │ PK entity_tag_id │
│ UQ value     │       │    entity_table  │
│    metadata  │       │    entity_id     │
└──────────────┘       └──────────────────┘

┌──────────────┐
│  api_keys    │
│──────────────│
│ PK key_id    │
│ FK user_id   │
│    key_hash  │
│    key_prefix│
│    name      │
│    is_active │
│    last_used │
│    created_at│
└──────────────┘
```

---

## 2. テーブル詳細設計 [MVP]

### 2.1 accounts — 勘定科目

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `account_id` | UUID | PK, DF gen_random_uuid() | 科目ID |
| `account_code` | VARCHAR(20) | NN, UQ | 科目コード（表示用） |
| `account_name` | VARCHAR(200) | NN | 科目名称 |
| `account_type` | VARCHAR(20) | NN, CK | 科目種別 |
| `normal_balance` | VARCHAR(6) | NN | 正常残高方向（`debit` / `credit`） |
| `parent_account_id` | UUID | FK(accounts) | 親科目（階層構造） |
| `is_active` | BOOLEAN | NN, DF TRUE | 有効/無効 |
| `metadata` | JSONB | DF '{}' | 拡張属性 |
| `created_at` | TIMESTAMPTZ | NN, DF now() | 作成日時 |
| `updated_at` | TIMESTAMPTZ | NN, DF now() | 更新日時 |

**CHECK制約**:
```sql
CHECK (account_type IN ('asset', 'liability', 'equity', 'revenue', 'expense'))
```

**インデックス**:
| インデックス名 | カラム | 種別 | 理由 |
|---------------|--------|------|------|
| `accounts_pkey` | `account_id` | PK | 主キー |
| `accounts_code_uq` | `account_code` | UNIQUE | コードの一意性 |
| `idx_accounts_type` | `account_type` | B-tree | 種別フィルタ |
| `idx_accounts_parent` | `parent_account_id` | B-tree | 階層探索 |
| `idx_accounts_active` | `account_code, account_name` (partial: WHERE is_active = true) | B-tree | 有効科目の検索 |

**DDL**:
```sql
CREATE TABLE accounts (
    account_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_code      VARCHAR(20) NOT NULL,
    account_name      VARCHAR(200) NOT NULL,
    account_type      VARCHAR(20) NOT NULL
                      CHECK (account_type IN (
                          'asset', 'liability', 'equity', 'revenue', 'expense'
                      )),
    normal_balance    VARCHAR(6) NOT NULL
                      CHECK (normal_balance IN ('debit', 'credit')),
    parent_account_id UUID REFERENCES accounts(account_id),
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    metadata          JSONB NOT NULL DEFAULT '{}',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT accounts_code_uq UNIQUE (account_code)
);

CREATE INDEX idx_accounts_type ON accounts(account_type);
CREATE INDEX idx_accounts_parent ON accounts(parent_account_id);
CREATE INDEX idx_accounts_active ON accounts(account_code, account_name) WHERE is_active = true;
```

---

### 2.2 journals — 仕訳ヘッダ

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `journal_id` | UUID | PK, DF gen_random_uuid() | 仕訳ID |
| `journal_date` | DATE | NN | 仕訳日付 |
| `description` | TEXT | | 摘要 |
| `source_type` | VARCHAR(50) | | 仕訳元種別 |
| `source_id` | UUID | FK(documents) | 証憑リンク |
| `status` | VARCHAR(20) | NN, DF 'draft', CK | 状態（draft/confirmed/reversed/deleted） |
| `fiscal_period` | VARCHAR(7) | | 会計期間 ('YYYY-MM') |
| `created_by` | VARCHAR(200) | | 作成者（ユーザーID or AIモデル名） |
| `metadata` | JSONB | DF '{}' | 拡張属性 |
| `created_at` | TIMESTAMPTZ | NN, DF now() | 作成日時 |
| `updated_at` | TIMESTAMPTZ | NN, DF now() | 更新日時 |

**CHECK制約**:
```sql
CHECK (status IN ('draft', 'confirmed', 'reversed', 'deleted'))
```

> `deleted` は `draft` からのみ遷移可能（論理削除）。02_business_flows_and_usecases.md の状態遷移図と一致。

**インデックス**:
| インデックス名 | カラム | 種別 | 理由 |
|---------------|--------|------|------|
| `journals_pkey` | `journal_id` | PK | 主キー |
| `idx_journals_date` | `journal_date` | B-tree | 日付範囲検索 |
| `idx_journals_status` | `status` | B-tree | ステータスフィルタ |
| `idx_journals_period` | `fiscal_period` | B-tree | 期間フィルタ |
| `idx_journals_source` | `source_type, source_id` | B-tree | ソーストレース |
| `idx_journals_created_by` | `created_by` | B-tree | 作成者フィルタ |
| `idx_journals_draft` | `journal_id` (partial: WHERE status = 'draft') | B-tree | ドラフト一覧 |
| `idx_journals_date_status` | `journal_date, status` | B-tree（複合） | レポート生成 |
| `idx_journals_confirmed_date` | `journal_date` (partial: WHERE status='confirmed') | B-tree | 確定仕訳のレポート高速化 |

**DDL**:
```sql
CREATE TABLE journals (
    journal_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_date  DATE NOT NULL,
    description   TEXT,
    source_type   VARCHAR(50),
    source_id     UUID REFERENCES documents(document_id),
    status        VARCHAR(20) NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'confirmed', 'reversed', 'deleted')),
    fiscal_period VARCHAR(7),
    created_by    VARCHAR(200),
    metadata      JSONB NOT NULL DEFAULT '{}',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_journals_date ON journals(journal_date);
CREATE INDEX idx_journals_status ON journals(status);
CREATE INDEX idx_journals_period ON journals(fiscal_period);
CREATE INDEX idx_journals_source ON journals(source_type, source_id);
CREATE INDEX idx_journals_created_by ON journals(created_by);
CREATE INDEX idx_journals_draft ON journals(journal_id) WHERE status = 'draft';
CREATE INDEX idx_journals_date_status ON journals(journal_date, status);
CREATE INDEX idx_journals_confirmed_date ON journals(journal_date)
    WHERE status = 'confirmed';
```

---

### 2.3 journal_lines — 仕訳明細

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `line_id` | UUID | PK, DF gen_random_uuid() | 明細ID |
| `journal_id` | UUID | NN, FK(journals) ON DELETE CASCADE | 仕訳ヘッダ |
| `account_id` | UUID | NN, FK(accounts) | 勘定科目 |
| `line_no` | SMALLINT | NN | 行番号（仕訳内の順序） |
| `amount` | NUMERIC(18,2) | NN, CK | 符号付き金額（正=借方、負=貸方） |
| `currency` | VARCHAR(3) | NN, DF 'JPY', FK(currencies) | 通貨コード |
| `amount_in_currency` | NUMERIC(18,2) | | 外貨建て原通貨額 |
| `tax_class_id` | UUID | FK(tax_classes) | 税区分 |
| `description` | TEXT | | 行摘要 |
| `tags` | JSONB | DF '[]' | タグ配列 |
| `ai_suggested` | BOOLEAN | NN, DF FALSE | AI提案フラグ |
| `ai_confidence` | NUMERIC(3,2) | CK(0〜1) | AI信頼度 |
| `metadata` | JSONB | DF '{}' | 拡張属性 |
| `created_at` | TIMESTAMPTZ | NN, DF now() | 作成日時 |

**CHECK制約**:
```sql
CHECK (amount <> 0)                     -- ゼロ不可
CHECK (ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 1))
```

**ユニーク制約**: `(journal_id, line_no)`

**インデックス**:
| インデックス名 | カラム | 種別 | 理由 |
|---------------|--------|------|------|
| `journal_lines_pkey` | `line_id` | PK | 主キー |
| `idx_jlines_journal` | `journal_id` | B-tree | 仕訳ヘッダJOIN |
| `idx_jlines_account` | `account_id` | B-tree | 科目別検索・元帳 |
| `idx_jlines_journal_account` | `journal_id, account_id` | B-tree（複合） | 複合検索 |
| `idx_jlines_tax_class` | `tax_class_id` | B-tree | 税区分集計 |
| `idx_jlines_ai` | `ai_suggested, ai_confidence` | B-tree (partial: WHERE ai_suggested = true) | AIレビュー |

**DDL**:
```sql
CREATE TABLE journal_lines (
    line_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_id         UUID NOT NULL REFERENCES journals(journal_id)
                       ON DELETE CASCADE,
    account_id         UUID NOT NULL REFERENCES accounts(account_id),
    line_no            SMALLINT NOT NULL,
    amount             NUMERIC(18,2) NOT NULL
                       CHECK (amount <> 0),
    currency           VARCHAR(3) NOT NULL DEFAULT 'JPY'
                       REFERENCES currencies(currency_code),
    amount_in_currency NUMERIC(18,2),
    tax_class_id       UUID REFERENCES tax_classes(tax_class_id),
    description        TEXT,
    tags               JSONB NOT NULL DEFAULT '[]',
    ai_suggested       BOOLEAN NOT NULL DEFAULT FALSE,
    ai_confidence      NUMERIC(3,2)
                       CHECK (ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 1)),
    metadata           JSONB NOT NULL DEFAULT '{}',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT jlines_journal_line_no_uq UNIQUE (journal_id, line_no)
);

CREATE INDEX idx_jlines_journal ON journal_lines(journal_id);
CREATE INDEX idx_jlines_account ON journal_lines(account_id);
CREATE INDEX idx_jlines_journal_account ON journal_lines(journal_id, account_id);
CREATE INDEX idx_jlines_tax_class ON journal_lines(tax_class_id);
CREATE INDEX idx_jlines_ai ON journal_lines(ai_suggested, ai_confidence)
    WHERE ai_suggested = true;
```

---

### 2.4 tax_classes — 税区分

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `tax_class_id` | UUID | PK, DF gen_random_uuid() | 税区分ID |
| `tax_code` | VARCHAR(20) | NN, UQ | 税区分コード |
| `tax_name` | VARCHAR(100) | NN | 税区分名称 |
| `rate` | NUMERIC(5,4) | NN | 税率（0.1000 = 10%） |
| `tax_type` | VARCHAR(20) | NN, DF 'both' | 売上/仕入区分（`sales`/`purchase`/`both`） |
| `calc_method` | VARCHAR(20) | NN, DF 'exclusive' | 計算方式（`exclusive`=外税/`inclusive`=内税） |
| `rounding` | VARCHAR(20) | NN, DF 'round_down' | 端数処理（`round_down`/`round_up`/`round_half_up`） |
| `is_active` | BOOLEAN | NN, DF TRUE | 有効/無効 |
| `metadata` | JSONB | DF '{}' | 拡張属性 |

**CHECK制約**:
```sql
CHECK (tax_type IN ('sales', 'purchase', 'both'))
CHECK (calc_method IN ('exclusive', 'inclusive'))
CHECK (rounding IN ('round_down', 'round_up', 'round_half_up'))
```

**初期データ**:
```sql
INSERT INTO tax_classes (tax_code, tax_name, rate, tax_type, calc_method) VALUES
('tax_10_sales',  '課税売上10%',      0.1000, 'sales',    'exclusive'),
('tax_8r_sales',  '軽減税率売上8%',   0.0800, 'sales',    'exclusive'),
('tax_10_purch',  '課税仕入10%',      0.1000, 'purchase', 'exclusive'),
('tax_8r_purch',  '課税仕入(軽減)8%', 0.0800, 'purchase', 'exclusive'),
('non_taxable',   '非課税',           0.0000, 'both',     'exclusive'),
('tax_exempt',    '免税',             0.0000, 'sales',    'exclusive'),
('not_applicable','不課税',           0.0000, 'both',     'exclusive');
```

---

### 2.5 currencies / currency_rates — 通貨・為替レート

**currencies**:
| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `currency_code` | VARCHAR(3) | PK | ISO 4217 通貨コード |
| `currency_name` | VARCHAR(100) | NN | 通貨名称 |
| `decimal_places` | SMALLINT | NN, DF 2 | 小数桁数 |
| `is_active` | BOOLEAN | NN, DF TRUE | 有効/無効 |

**currency_rates**:
| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `rate_id` | UUID | PK, DF gen_random_uuid() | レートID |
| `base_currency` | VARCHAR(3) | NN, FK(currencies) | ベース通貨 |
| `target_currency` | VARCHAR(3) | NN, FK(currencies) | ターゲット通貨 |
| `rate` | NUMERIC(18,8) | NN | レート |
| `rate_date` | DATE | NN | レート日付 |
| `source` | VARCHAR(100) | | ソース（'ecb', 'boj', 'manual'） |

**ユニーク制約**: `(base_currency, target_currency, rate_date)`

**インデックス**:
| インデックス名 | カラム | 理由 |
|---------------|--------|------|
| `idx_crates_pair_date` | `base_currency, target_currency, rate_date DESC` | 最新レート取得 |

---

### 2.6 documents — 証憑

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `document_id` | UUID | PK, DF gen_random_uuid() | 証憑ID |
| `file_url` | TEXT | NN | ファイルURL（オブジェクトストレージ） |
| `file_type` | VARCHAR(50) | | ファイル種別 |
| `file_hash` | VARCHAR(64) | | SHA-256ハッシュ（重複検知用） |
| `file_size` | INTEGER | | ファイルサイズ（バイト） |
| `raw_text` | TEXT | | OCR/テキスト抽出結果 |
| `source` | VARCHAR(100) | | 取込元 ('upload', 'email', 'api') |
| `status` | VARCHAR(20) | NN, DF 'pending', CK | 処理状態 |
| `metadata` | JSONB | DF '{}' | 拡張属性 |
| `created_at` | TIMESTAMPTZ | NN, DF now() | 作成日時 |

**CHECK制約**:
```sql
CHECK (status IN ('pending', 'processed', 'failed', 'archived'))
```

**インデックス**:
| インデックス名 | カラム | 理由 |
|---------------|--------|------|
| `idx_documents_status` | `status` | 未処理証憑の検索 |
| `idx_documents_hash` | `file_hash` | 重複検知 |
| `idx_documents_created` | `created_at` | 日付フィルタ |

---

### 2.7 ai_annotations — AI判断ログ

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `annotation_id` | UUID | PK, DF gen_random_uuid() | 判断ログID |
| `target_table` | VARCHAR(50) | NN | 対象テーブル名 |
| `target_id` | UUID | NN | 対象レコードID |
| `model_name` | VARCHAR(100) | NN | AIモデル名 |
| `task_type` | VARCHAR(50) | NN | タスク種別 |
| `input_summary` | TEXT | | 入力データ要約 |
| `output_json` | JSONB | NN | 推論結果 |
| `confidence` | NUMERIC(3,2) | CK(0〜1) | 信頼度 |
| `processing_ms` | INTEGER | | 処理時間(ms) |
| `created_at` | TIMESTAMPTZ | NN, DF now() | 作成日時 |

**インデックス**:
| インデックス名 | カラム | 理由 |
|---------------|--------|------|
| `idx_ai_annotations_target` | `target_table, target_id` | 対象別検索 |
| `idx_ai_annotations_model` | `model_name, task_type` | モデル別分析 |
| `idx_ai_annotations_created` | `created_at` | 日付フィルタ |

---

### 2.8 users — ユーザー

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `user_id` | UUID | PK, DF gen_random_uuid() | ユーザーID |
| `username` | VARCHAR(100) | NN, UQ | ユーザー名 |
| `email` | VARCHAR(255) | | メールアドレス |
| `password_hash` | VARCHAR(255) | | パスワードハッシュ（将来のUI認証用） |
| `role` | VARCHAR(50) | NN, DF 'editor', CK | ロール |
| `is_active` | BOOLEAN | NN, DF TRUE | 有効/無効 |
| `metadata` | JSONB | DF '{}' | 拡張属性 |
| `created_at` | TIMESTAMPTZ | NN, DF now() | 作成日時 |

**CHECK制約**:
```sql
CHECK (role IN ('admin', 'editor', 'viewer', 'ai_agent'))
```

---

### 2.9 api_keys — API キー

コンセプト文書では未定義だが、MVP の認証機能に必要なため追加する。

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `key_id` | UUID | PK, DF gen_random_uuid() | キーID |
| `user_id` | UUID | NN, FK(users) | 所有者 |
| `key_hash` | VARCHAR(255) | NN | bcryptハッシュ |
| `key_prefix` | VARCHAR(8) | NN | キーの先頭8文字（識別用） |
| `name` | VARCHAR(100) | | キー名称（「本番用」等） |
| `is_active` | BOOLEAN | NN, DF TRUE | 有効/無効 |
| `last_used_at` | TIMESTAMPTZ | | 最終使用日時 |
| `created_at` | TIMESTAMPTZ | NN, DF now() | 作成日時 |

**インデックス**:
| インデックス名 | カラム | 理由 |
|---------------|--------|------|
| `idx_api_keys_user` | `user_id` | ユーザー別キー一覧 |
| `idx_api_keys_prefix` | `key_prefix` | キー検索（認証時） |

**DDL**:
```sql
CREATE TABLE api_keys (
    key_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(user_id),
    key_hash    VARCHAR(255) NOT NULL,
    key_prefix  VARCHAR(8) NOT NULL,
    name        VARCHAR(100),
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    last_used_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_api_keys_user ON api_keys(user_id);
CREATE INDEX idx_api_keys_prefix ON api_keys(key_prefix);
```

---

### 2.13 `plugins` — プラグインメタデータ [MVP] ← 競合分析追加

> **競合分析**: AIプラグインSDKの差別化を支えるメタデータ管理テーブル。

```sql
CREATE TABLE plugins (
    plugin_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name         VARCHAR(100) NOT NULL UNIQUE,
    version      VARCHAR(20)  NOT NULL,
    description  TEXT,
    author       VARCHAR(200),
    entry_point  VARCHAR(500) NOT NULL,         -- プラグインのHTTPエンドポイントURL
    permissions  TEXT[]       NOT NULL DEFAULT '{}',  -- 'read:journals', 'write:ai_annotations' 等
    hooks        TEXT[]       NOT NULL DEFAULT '{}',  -- 'onJournalCreated', 'onJournalConfirmed' 等
    config_schema JSONB       DEFAULT '{}',     -- プラグイン固有設定のJSONスキーマ
    config_values JSONB       DEFAULT '{}',     -- 実際の設定値
    status       VARCHAR(20)  NOT NULL DEFAULT 'registered'
                 CHECK (status IN ('registered', 'active', 'inactive', 'error')),
    error_message TEXT,                          -- エラー時のメッセージ
    last_health_check TIMESTAMPTZ,              -- 最終ヘルスチェック日時
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- インデックス
CREATE INDEX idx_plugins_status ON plugins(status);
CREATE INDEX idx_plugins_name   ON plugins(name);
```

---

### 2.14 `refresh_tokens` — JWT リフレッシュトークン管理 [MVP] ← 競合分析追加

> **競合分析**: 基本RBACの実装。Admin/Editor/Viewer/AI Agent の4ロール（§2.8 users テーブルで定義済み）。

```sql
-- users テーブルに role カラムを追加（ALTER TABLE）
-- ※ CREATE TABLE users の role カラムで定義済み（4ロール: admin/editor/viewer/ai_agent）
-- ALTER TABLE は不要（§2.8 の CREATE TABLE で定義済みのため）

-- JWT リフレッシュトークン管理
CREATE TABLE refresh_tokens (
    token_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash   VARCHAR(128) NOT NULL,          -- bcrypt ハッシュ
    expires_at   TIMESTAMPTZ  NOT NULL,
    revoked_at   TIMESTAMPTZ,                    -- NULL = 有効
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    ip_address   INET,
    user_agent   TEXT
);

CREATE INDEX idx_refresh_tokens_user    ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at) WHERE revoked_at IS NULL;
```

---

### 2.10 audit_logs — 監査ログ

| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `log_id` | UUID | PK, DF gen_random_uuid() | ログID |
| `user_id` | UUID | FK(users) | 操作者 |
| `action` | VARCHAR(50) | NN | 操作種別 |
| `target_table` | VARCHAR(50) | NN | 対象テーブル |
| `target_id` | UUID | NN | 対象ID |
| `old_values` | JSONB | | 変更前の値 |
| `new_values` | JSONB | | 変更後の値 |
| `ip_address` | VARCHAR(45) | | IPアドレス |
| `created_at` | TIMESTAMPTZ | NN, DF now() | 操作日時 |

**action の値**:
```
'create', 'update', 'delete', 'confirm', 'reverse', 'login', 'logout'
```

**インデックス**:
| インデックス名 | カラム | 理由 |
|---------------|--------|------|
| `idx_audit_target` | `target_table, target_id` | 対象別追跡 |
| `idx_audit_user` | `user_id` | 操作者別追跡 |
| `idx_audit_action` | `action` | アクション別フィルタ |
| `idx_audit_created` | `created_at` | 日付フィルタ・アーカイブ |

---

### 2.11 tags / entity_tags — タグ

**tags**:
| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `tag_id` | UUID | PK, DF gen_random_uuid() | タグID |
| `tag_category` | VARCHAR(50) | NN | カテゴリ |
| `tag_value` | VARCHAR(200) | NN | 値 |
| `metadata` | JSONB | DF '{}' | 拡張属性 |

**ユニーク制約**: `(tag_category, tag_value)`

**entity_tags**:
| カラム | 型 | 制約 | 説明 |
|--------|-----|------|------|
| `entity_tag_id` | UUID | PK, DF gen_random_uuid() | エンティティタグID |
| `entity_table` | VARCHAR(50) | NN | 対象テーブル名 |
| `entity_id` | UUID | NN | 対象レコードID |
| `tag_id` | UUID | NN, FK(tags) | タグ |

**ユニーク制約**: `(entity_table, entity_id, tag_id)`

**インデックス**:
| インデックス名 | カラム | 理由 |
|---------------|--------|------|
| `idx_entity_tags_entity` | `entity_table, entity_id` | エンティティ別タグ一覧 |
| `idx_entity_tags_tag` | `tag_id` | タグ別エンティティ一覧 |

---

## 3. ビュー定義 [MVP]

### 3.1 v_flat_transactions — AI用フラットビュー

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
    (
        SELECT SUM(CASE WHEN jl.amount > 0 THEN jl.amount ELSE 0 END)
        FROM journal_lines jl
        WHERE jl.journal_id = j.journal_id
    ) AS total_debit,
    (
        SELECT SUM(CASE WHEN jl.amount < 0 THEN ABS(jl.amount) ELSE 0 END)
        FROM journal_lines jl
        WHERE jl.journal_id = j.journal_id
    ) AS total_credit,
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

### 3.2 v_ai_safe_transactions — 機密除外ビュー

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
    metadata - '{bank_account,personal_info,ssn}'::text[] AS safe_metadata
FROM v_flat_transactions;
```

### 3.3 v_account_balances — 科目別残高ビュー

```sql
CREATE VIEW v_account_balances AS
SELECT
    a.account_id,
    a.account_code,
    a.account_name,
    a.account_type,
    j.fiscal_period,
    SUM(CASE WHEN jl.amount > 0 THEN jl.amount ELSE 0 END) AS debit_total,
    SUM(CASE WHEN jl.amount < 0 THEN ABS(jl.amount) ELSE 0 END) AS credit_total,
    SUM(jl.amount) AS balance
FROM journal_lines jl
JOIN journals j ON j.journal_id = jl.journal_id
    AND j.status = 'confirmed'
JOIN accounts a ON a.account_id = jl.account_id
GROUP BY a.account_id, a.account_code, a.account_name, a.account_type, j.fiscal_period;
```

### 3.4 `v_trial_balance` — 試算表ビュー [MVP] ← 競合分析追加

> **競合分析**: 全競合が試算表機能を提供。高速レスポンスのためビューを定義。

```sql
CREATE VIEW v_trial_balance AS
SELECT
    a.account_id,
    a.account_code,
    a.account_name,
    a.account_type,
    a.parent_account_id,
    COALESCE(SUM(CASE WHEN jl.amount > 0 THEN jl.amount ELSE 0 END), 0) AS debit_total,
    COALESCE(SUM(CASE WHEN jl.amount < 0 THEN ABS(jl.amount) ELSE 0 END), 0) AS credit_total,
    COALESCE(SUM(jl.amount), 0) AS balance
FROM accounts a
LEFT JOIN journal_lines jl ON jl.account_id = a.account_id
LEFT JOIN journals j ON j.journal_id = jl.journal_id AND j.status = 'confirmed'
WHERE a.is_active = true
GROUP BY a.account_id, a.account_code, a.account_name, a.account_type, a.parent_account_id
ORDER BY a.account_code;
```

**利用方法**: APIレイヤーで `WHERE j.journal_date <= :date_to` を動的に追加して期間指定。

**注意**: このビューは全期間の集計。期間指定時はAPI側で直接クエリを発行する方が効率的。大量データ時はマテリアライズドビューへの移行を検討。

---

## 4. トリガー・関数 [MVP]

### 4.1 updated_at 自動更新

```sql
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- accounts
CREATE TRIGGER set_accounts_updated_at
    BEFORE UPDATE ON accounts
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- journals
CREATE TRIGGER set_journals_updated_at
    BEFORE UPDATE ON journals
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
```

### 4.2 仕訳の貸借一致チェックトリガー

アプリケーション層でチェックするが、DBレベルでもセーフティネットとして設置する。

```sql
CREATE OR REPLACE FUNCTION check_journal_balance()
RETURNS TRIGGER AS $$
DECLARE
    total NUMERIC(18,2);
BEGIN
    SELECT COALESCE(SUM(amount), 0)
    INTO total
    FROM journal_lines
    WHERE journal_id = NEW.journal_id;

    IF total <> 0 THEN
        RAISE EXCEPTION 'Journal % is imbalanced: SUM(amount)=%',
            NEW.journal_id, total;
    END IF;

    RETURN NULL;  -- AFTER trigger
END;
$$ LANGUAGE plpgsql;

-- journal の status が confirmed に変更された時にチェック
CREATE TRIGGER check_balance_on_confirm
    AFTER UPDATE OF status ON journals
    FOR EACH ROW
    WHEN (NEW.status = 'confirmed' AND OLD.status = 'draft')
    EXECUTE FUNCTION check_journal_balance();
```

> **注意**: このトリガーは確定時のみ発火する。ドラフト保存時は貸借不一致を許容する設計も可能だが、MVP では API 層で常にチェックする方針とし、トリガーはフェイルセーフ。

### 4.3 無効科目使用の防止トリガー

```sql
CREATE OR REPLACE FUNCTION check_active_account()
RETURNS TRIGGER AS $$
DECLARE
    acct_active BOOLEAN;
BEGIN
    SELECT is_active INTO acct_active
    FROM accounts WHERE account_id = NEW.account_id;

    IF NOT acct_active THEN
        RAISE EXCEPTION 'Account % is inactive', NEW.account_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_active_account_on_insert_or_update
    BEFORE INSERT OR UPDATE OF account_id ON journal_lines
    FOR EACH ROW EXECUTE FUNCTION check_active_account();
```

---

## 5. マイグレーション戦略 [MVP]

### 5.1 ツール

| ツール | 用途 |
|--------|------|
| Drizzle ORM migrations | スキーママイグレーション |
| カスタムスクリプト | 初期データ投入（seed） |

### 5.2 マイグレーション実行順序

```
0001_create_currencies.sql          -- 通貨（他テーブルの FK 参照先）
0002_create_tax_classes.sql         -- 税区分
0003_create_accounts.sql            -- 勘定科目
0004_create_documents.sql           -- 証憑
0005_create_users.sql               -- ユーザー
0006_create_api_keys.sql            -- APIキー
0007_create_journals.sql            -- 仕訳ヘッダ（documents FK）
0008_create_journal_lines.sql       -- 仕訳明細（journals, accounts, tax_classes FK）
0009_create_ai_annotations.sql      -- AI判断ログ
0010_create_audit_logs.sql          -- 監査ログ
0011_create_tags.sql                -- タグ
0012_create_entity_tags.sql         -- エンティティタグ
0013_create_currency_rates.sql      -- 為替レート
0014_create_views.sql               -- ビュー
0015_create_triggers.sql            -- トリガー・関数
0016_seed_currencies.sql            -- 通貨初期データ
0017_seed_tax_classes.sql           -- 税区分初期データ
0018_create_plugins.sql             -- プラグインメタデータテーブル
0019_add_user_roles.sql             -- ユーザーロール(RBAC)追加
0020_create_refresh_tokens.sql      -- リフレッシュトークン管理
0021_create_bank_accounts.sql       -- 銀行口座マスタ（Phase 2用）
0022_create_bank_transactions.sql   -- 銀行明細（Phase 2用）
0023_add_trial_balance_indexes.sql  -- 試算表最適化インデックス
0024_create_v_trial_balance.sql     -- 試算表ビュー
```

### 5.3 マイグレーションルール

| ルール | 説明 |
|--------|------|
| 前方互換性 | 新しいカラム追加は DF 指定 or NULL 許容で。既存データを壊さない |
| ロールバック | 各マイグレーションには DOWN (ロールバック) を必ず用意 |
| 命名規則 | `{番号}_{create|alter|drop}_{テーブル名}.sql` |
| テスト | マイグレーション実行後にスキーマ整合性テストを実行 |
| 本番実行 | `docker compose exec ledger-api npm run db:migrate` |

---

## 6. 初期データ（Seed）[MVP]

### 6.1 通貨マスタ

```sql
INSERT INTO currencies (currency_code, currency_name, decimal_places) VALUES
('JPY', '日本円',            0),
('USD', '米ドル',            2),
('EUR', 'ユーロ',            2),
('GBP', '英ポンド',          2),
('CNY', '人民元',            2),
('KRW', '韓国ウォン',        0),
('SGD', 'シンガポールドル',    2),
('THB', 'タイバーツ',         2);
```

### 6.2 勘定科目テンプレート（日本基準）

```sql
-- 資産
INSERT INTO accounts (account_code, account_name, account_type) VALUES
('1000', '流動資産',     'asset'),
('1100', '現金及び預金', 'asset'),
('1110', '現金',         'asset'),
('1120', '普通預金',     'asset'),
('1130', '当座預金',     'asset'),
('1200', '売掛金',       'asset'),
('1300', '棚卸資産',     'asset'),
('1400', '前払費用',     'asset'),
('1500', '仮払金',       'asset'),
('1510', '仮払消費税',   'asset'),
('1600', '未収入金',     'asset'),
('2000', '固定資産',     'asset'),
('2100', '建物',         'asset'),
('2200', '車両運搬具',   'asset'),
('2300', '工具器具備品', 'asset'),
('2400', 'ソフトウェア', 'asset'),

-- 負債
('3000', '流動負債',     'liability'),
('3100', '買掛金',       'liability'),
('3200', '未払金',       'liability'),
('3300', '未払費用',     'liability'),
('3400', '前受金',       'liability'),
('3500', '預り金',       'liability'),
('3510', '仮受消費税',   'liability'),
('3600', '短期借入金',   'liability'),
('3700', '未払法人税等', 'liability'),
('4000', '固定負債',     'liability'),
('4100', '長期借入金',   'liability'),

-- 純資産
('5000', '純資産',         'equity'),
('5100', '資本金',         'equity'),
('5200', '資本剰余金',     'equity'),
('5300', '利益剰余金',     'equity'),
('5310', '繰越利益剰余金', 'equity'),

-- 収益
('6000', '売上高',       'revenue'),
('6100', '売上',         'revenue'),
('6200', '雑収入',       'revenue'),
('6300', '受取利息',     'revenue'),

-- 費用
('7000', '売上原価',     'expense'),
('7100', '仕入',         'expense'),
('8000', '販売費及び一般管理費', 'expense'),
('8100', '給与手当',     'expense'),
('8200', '法定福利費',   'expense'),
('8300', '旅費交通費',   'expense'),
('8400', '通信費',       'expense'),
('8500', '消耗品費',     'expense'),
('8600', '水道光熱費',   'expense'),
('8700', '地代家賃',     'expense'),
('8800', '減価償却費',   'expense'),
('8900', '支払手数料',   'expense'),
('8910', '広告宣伝費',   'expense'),
('8920', '交際費',       'expense'),
('8930', '保険料',       'expense'),
('8940', '租税公課',     'expense'),
('8950', '雑費',         'expense'),
('9000', '営業外費用',   'expense'),
('9100', '支払利息',     'expense'),
('9200', '為替差損',     'expense'),
('9500', '法人税等',     'expense');
```

> **注意**: 上記はテンプレートであり、ユーザーは初期セットアップ時（BF-01）にカスタマイズ可能。`parent_account_id` は挿入後にUPDATEで設定するか、seed スクリプトで順序付き挿入する。

---

## 7. データ容量見積もり [MVP]

中小企業（月間仕訳1,000件、3行/仕訳平均）の1年分で試算。

| テーブル | レコード/年 | 行サイズ概算 | 年間容量 |
|---------|------------|-------------|---------|
| journals | 12,000 | 500B | 6 MB |
| journal_lines | 36,000 | 300B | 11 MB |
| accounts | 100 | 500B | 50 KB |
| documents | 12,000 | 200B (メタのみ) | 2 MB |
| documents (ファイル) | 12,000 | 500KB 平均 | 6 GB |
| ai_annotations | 12,000 | 1KB | 12 MB |
| audit_logs | 50,000 | 500B | 25 MB |
| tags / entity_tags | 5,000 | 200B | 1 MB |
| **DB合計** | | | **〜60 MB** |
| **ファイル合計** | | | **〜6 GB** |

> PostgreSQL は10年分でも 600 MB 程度。ファイルストレージ（MinIO）が主なストレージ消費。

---

## 7.5 Phase 2 事前テーブル ← 競合分析追加

> **競合分析**: 銀行連携のPhase 2前倒しに備え、MVPマイグレーション時にテーブルを事前作成。

```sql
-- 銀行口座マスタ（Phase 2 用、MVP時に空テーブルとして作成）
CREATE TABLE bank_accounts (
    bank_account_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id      UUID REFERENCES accounts(account_id),  -- 紐付く勘定科目
    bank_name       VARCHAR(200) NOT NULL,
    branch_name     VARCHAR(200),
    account_number  VARCHAR(50),                -- 暗号化推奨
    account_type    VARCHAR(20) DEFAULT 'ordinary'
                    CHECK (account_type IN ('ordinary', 'current', 'savings', 'credit_card')),
    api_provider    VARCHAR(50),                -- 銀行APIプロバイダ名
    api_credentials JSONB DEFAULT '{}',         -- 暗号化済みAPI認証情報
    sync_enabled    BOOLEAN DEFAULT false,
    last_sync_at    TIMESTAMPTZ,
    sync_status     VARCHAR(20) DEFAULT 'pending'
                    CHECK (sync_status IN ('pending', 'syncing', 'completed', 'error')),
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 銀行明細（Phase 2 用）
CREATE TABLE bank_transactions (
    txn_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bank_account_id UUID NOT NULL REFERENCES bank_accounts(bank_account_id),
    txn_date        DATE NOT NULL,
    amount          NUMERIC(18,2) NOT NULL,
    balance_after   NUMERIC(18,2),
    description     TEXT,
    counterparty    VARCHAR(200),
    reference       VARCHAR(100),
    matched_journal_id UUID REFERENCES journals(journal_id),  -- マッチング済み仕訳
    match_status    VARCHAR(20) DEFAULT 'unmatched'
                    CHECK (match_status IN ('unmatched', 'matched', 'ignored')),
    raw_data        JSONB DEFAULT '{}',         -- 銀行APIからの生データ
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_bank_txn_account ON bank_transactions(bank_account_id, txn_date);
CREATE INDEX idx_bank_txn_status  ON bank_transactions(match_status) WHERE match_status = 'unmatched';
```

---

## 8. 将来拡張テーブル（Phase 3）

Phase 3 で追加するテーブルの概要。詳細設計は Phase 3 開始時に行う。

| テーブル | 概要 | Phase |
|---------|------|-------|
| `companies` | 会社マスタ（マルチテナント/連結） | P3 |
| `books` | 帳簿マスタ（会計基準別帳簿） | P3 |
| `divisions` | 部門マスタ | P3 |
| `fiscal_periods` | 会計期間マスタ（正式版） | P3 |
| `balances` | 残高サマリ（高速集計） | P3 |
| `dimensions` | 汎用次元マスタ | P3 |
| `dimension_links` | 次元リンク | P3 |
| `intercompany_links` | IC取引リンク | P3 |
| `consolidation_entries` | 連結仕訳 | P3 |
| `user_permissions` | 細粒度権限 | P3 |

**既存テーブルへの変更（Phase 3）**:
- `journals`: `company_id`, `book_id` カラム追加（FK）
- `journal_lines`: `division_id` カラム追加（FK）
- `accounts`: `company_id` カラム追加（会社別科目体系）

---

## 9. パフォーマンスチューニング指針 [MVP]

### 9.1 PostgreSQL 設定推奨値

```ini
# postgresql.conf（MVP: 小規模向け）
shared_buffers = 256MB
effective_cache_size = 768MB
work_mem = 16MB
maintenance_work_mem = 128MB
max_connections = 50
random_page_cost = 1.1        # SSD前提
```

### 9.2 クエリ最適化の方針

| 対象 | 方針 |
|------|------|
| レポート生成（試算表/PL/BS） | `journal_date` + `status` の複合インデックスを活用。confirmed のみ集計 |
| 総勘定元帳 | `account_id` + `journal_id` の複合インデックス |
| AI フラットビュー | ビュー内のサブクエリはMATERIALIZED VIEW化を Phase 2 で検討 |
| 監査ログ | `created_at` でパーティション化を Phase 3 で検討 |
| ドラフト一覧 | `WHERE status = 'draft'` のパーシャルインデックス |

#### 9.2.1 試算表クエリ最適化 ← 競合分析追加

```sql
-- 試算表の高速集計用コンポジットインデックス
CREATE INDEX idx_journal_confirmed_date
    ON journals(status, journal_date)
    WHERE status = 'confirmed';

CREATE INDEX idx_journal_lines_account_amount
    ON journal_lines(account_id, amount);

-- LLM最適化ビュー用インデックス
CREATE INDEX idx_journals_ai_view
    ON journals(status, journal_date, source_type)
    WHERE status = 'confirmed';
```

**期待される効果**: 試算表クエリを100ms以内で返却（1万仕訳規模時）

### 9.3 VACUUM・ANALYZE

```sql
-- 自動VACUUM はデフォルトで有効
-- 大量仕訳登録後に手動実行を推奨
ANALYZE journals;
ANALYZE journal_lines;
```

---

## 10. コンセプトとの差分・追加事項

コンセプト（00_system_concept.md v0.3.0）のスキーマからの差分。

| 項目 | コンセプト | 本設計書での変更 | 理由 |
|------|-----------|----------------|------|
| `api_keys` テーブル | 未定義 | 新規追加 | MVP認証機能に必要 |
| `documents.file_hash` | 未定義 | 追加 | 重複検知（BF-03 E4） |
| `documents.file_size` | 未定義 | 追加 | アップロード制限チェック |
| `users.password_hash` | 未定義 | 追加 | 将来のUI認証に備え |
| `audit_logs.action` | 未定義の値 | `login`/`logout` 追加 | G-4（ログイン履歴）対応 |
| `v_account_balances` | 未定義 | 新規追加 | レポート生成の効率化 |
| journal_lines CHECK | 部分的 | amount <> 0 チェック | 符号付き金額のゼロ値を防止 |
| journal_lines.currency | FK なし | FK(currencies) 追加 | 通貨コードの参照整合性 |
| journals.status | 3値 | `deleted` 追加（4値） | 02の状態遷移図と整合 |
| tax_classes | 基本のみ | `tax_type`/`calc_method`/`rounding` 追加 | 日本の消費税制度要件 |
| 確定時トリガー | 未定義 | 追加 | 貸借一致のDB層セーフティネット |
| 無効科目トリガー | 未定義 | 追加（INSERT + UPDATE対応） | 無効科目使用のDB層防止 |
| idx_journals_confirmed_date | 未定義 | 追加 | レポート生成高速化 |

---

## 変更履歴

| バージョン | 日付 | 変更内容 |
|-----------|------|----------|
| 0.1.0 | 2026-02-07 | 初版作成。MVP全テーブル詳細設計（12テーブル+3ビュー）、インデックス設計、トリガー/関数、マイグレーション戦略、初期データ、容量見積もり、パフォーマンス指針 |
| 0.2.0 | 2026-02-07 | Codex CLIレビュー反映: (1) journals.statusにdeleted追加、(2) idx_accounts_active修正、(3) journal_lines.currencyにFK追加、(4) tax_classesにtax_type/calc_method/rounding追加、(5) レポート用パーシャルインデックス追加、(6) 無効科目トリガーをUPDATE対応に拡張 |
| 0.3.0 | 2026-02-08 | 競合分析に基づく追加: v_trial_balance(3.4)、plugins(2.13)、user_roles/refresh_tokens(2.14)、bank_accounts/bank_transactions(7.5)、試算表インデックス(9.2.1)、マイグレーション018-024 |
| 0.4.0 | 2026-02-08 | 符号付き金額モデルへの移行: journal_linesのdebit/creditをamount(正=借方,負=貸方)に統一、line_no追加、accountsにnormal_balance追加、全ビュー・トリガーをSUM(amount)=0方式に更新 |
