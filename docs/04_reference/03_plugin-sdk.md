# プラグインSDK

> プラグインインターフェース定義・ライフサイクル・マニフェスト

**バージョン**: 1.0.0
**最終更新**: 2026-02-08
**ステータス**: ドラフト

---

## 1. プラグインインターフェース

### 1.1 基本インターフェース

すべてのプラグインが実装すべき基本インターフェース。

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

### 1.2 AI処理プラグインインターフェース

AI処理を行うプラグイン向けの拡張インターフェース。

```typescript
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

---

## 2. ライフサイクル

プラグインは以下の4つの状態遷移を持つ。

```
register → activate → deactivate → uninstall
              ↑            │
              └────────────┘
```

### 2.1 ライフサイクルインターフェース

```typescript
interface PluginLifecycle {
  // 登録: マニフェストを検証し、プラグインをシステムに登録
  register(manifest: PluginManifest): Promise<PluginRegistration>;

  // 有効化: プラグインを起動し、Webhookの購読を開始
  activate(pluginId: string): Promise<void>;

  // 無効化: プラグインを停止し、Webhookの購読を解除
  deactivate(pluginId: string): Promise<void>;

  // アンインストール: プラグインをシステムから完全に削除
  uninstall(pluginId: string): Promise<void>;
}
```

### 2.2 各フェーズの詳細

| フェーズ | 処理内容 |
|----------|---------|
| **register** | マニフェストの検証、権限チェック、`plugins` テーブルへの登録 |
| **activate** | プラグインの初期化、Webhook購読の開始、ヘルスチェック開始 |
| **deactivate** | Webhook購読の解除、進行中タスクの完了待ち、状態の保存 |
| **uninstall** | プラグインデータの削除、`plugins` テーブルからの削除 |

---

## 3. マニフェスト

プラグインの宣言的な定義。インストール時にシステムが検証する。

### 3.1 マニフェストインターフェース

```typescript
interface PluginManifest {
  name: string;           // プラグイン名（一意）
  version: string;        // セマンティックバージョニング
  description: string;    // プラグインの説明
  author: string;         // 作者名
  permissions: PluginPermission[];  // 必要な権限
  hooks: PluginHook[];              // 購読するWebhookイベント
  configSchema?: JSONSchema;        // プラグイン固有の設定スキーマ
}
```

### 3.2 権限（Permissions）

プラグインが要求できる権限の一覧。最小権限の原則に従い、必要な権限のみを宣言する。

| 権限 | 説明 |
|------|------|
| `read:journals` | 仕訳データの読み取り |
| `write:journals` | 仕訳の作成・更新（draftのみ） |
| `read:accounts` | 勘定科目の読み取り |
| `write:accounts` | 勘定科目の作成・更新 |
| `read:documents` | 証憑データの読み取り |
| `write:documents` | 証憑のアップロード |
| `read:balances` | 残高データの読み取り |
| `read:ai_annotations` | AIアノテーションの読み取り |
| `write:ai_annotations` | AIアノテーションの作成 |

### 3.3 Webhookフック

プラグインが購読できるイベント。

| フック | トリガー |
|--------|---------|
| `onJournalCreated` | 仕訳が作成された時 |
| `onJournalConfirmed` | 仕訳が確定された時 |
| `onJournalReversed` | 仕訳が逆仕訳で取り消された時 |
| `onPeriodClosed` | 会計期間が締められた時 |
| `onDocumentUploaded` | 証憑がアップロードされた時 |

---

## 4. プラグインコンテキスト

プラグイン実行時に自動的に注入されるコンテキスト情報。

```typescript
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
```

### 4.1 AccountDictionary

勘定科目辞書は、AIが科目推定を行う際の「語彙リスト」として機能する。階層構造を含み、親科目→子科目の関係をたどることで、より正確な分類が可能になる。

### 4.2 recentJournals

直近の仕訳データ（`v_flat_transactions` 形式）が提供される。プラグインはこれを参照して、過去の類似仕訳に基づく推定を行える。

### 4.3 AIProvider

プロバイダ抽象レイヤーを通じて、プラグインは任意のAIモデルにアクセスできる。使用するモデルは `config/ai.yaml` の設定に従う。

---

## 5. MVP組み込みプラグイン

Phase 1で実装する3つの組み込みプラグイン。

| プラグイン | 機能 | AI手法 |
|-----------|------|--------|
| `auto-categorize` | 摘要テキストから勘定科目を自動推定 | Embeddings + 類似仕訳検索 |
| `anomaly-detect` | 過去データからの外れ値を検出・説明 | 統計+LLMハイブリッド |
| `split-suggest` | 自然言語入力→複合仕訳の自動分割 | LLM（給与→給与+社保+税金） |

### 5.1 auto-categorize

摘要テキストと金額パターンから、最適な勘定科目を推定する。過去の仕訳をベクトル化し、類似度検索で候補を生成した上で、LLMが最終判断を行う。

### 5.2 anomaly-detect

過去の仕訳パターン（科目×金額×頻度）から統計的な外れ値を検出し、LLMがその理由を自然言語で説明する。月末レビュー時のチェックリスト自動生成にも活用。

### 5.3 split-suggest

「給与を支払った」のような自然言語入力から、給与手当・源泉所得税・社会保険料・住民税などの複合仕訳を自動生成する。税区分・社保料率などのマスタデータを参照して正確な分割を行う。

---

## 変更履歴

| バージョン | 日付 | 変更内容 |
|-----------|------|----------|
| 1.0.0 | 2026-02-08 | 00_system_concept.md から分離 — プラグインSDK仕様を独立ドキュメント化 |
