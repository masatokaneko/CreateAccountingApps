# 戦略的示唆 (Strategic Implications)

## 1. 開発すべき機能 (What to Build)

### 1.1 差別化の核となる機能（必須）

#### AI-友好的なデータモデルと API レイヤー
**戦略的意義**: Puzzle, Digits, Vic.ai などの AI-first スタートアップは全て「AI-optimized」なデータモデルを内部に構築している。一方、freee, MF, 弥生は既存レガシースキーマの上に AI 機能を付け足している。

**実装方針 (Phase 1 MVP に含める)**:
- 仕訳帳（journal）の構造を、LLM コンテキストウィンドウに最適化：
  - 金額（amount）、摘要（description）、補助科目（sub-account）、タグ（memo_tags）を平坦化
  - 会計処理の「意図」を明示的に記録できるメタフィールド（transaction_intent, entity_type など）
  - Beancount が v3 で実装している「LLM-native」アプローチを参考に、自然言語パースと構造化データの相互変換を API レベルで実装
- REST API が LLM-friendly な JSON スキーマを返す：
  - スキーマは Pydantic や Zod で定義し、型安全性を確保
  - `GET /api/journals/ai-view?format=llm` で、LLM プロンプトに最適な形式を返す
  - LLM コンテキストを「圧縮」する仕組み（要約済み集計、フィルタリング）

**競合との比較**:
- freee/MF/弥生: API は存在するが、LLM との対話を想定していない
- Beancount: LLM-first だが、単一ユーザー、Python、スケーラビリティ欠如
- Puzzle/Digits: 閉鎖的、LLM 統合は内部実装

**当社の優位性**: オープンソース + 自社ホストで LLM-friendly API を公開することで、ユーザー自身がカスタム AI ワークフロー、LLM エージェント、RAG を構築できる生態系を提供

---

#### AI プラグインのフレームワークと実装例
**戦略的意義**: Odoo や ERPNext も「AI」をうたい始めたが、プラグイン化されていない。当社が AI の挿し込みを容易にすれば、コミュニティがカスタムプラグインを作成する。

**実装方針 (Phase 1 MVP に含める)**:
- AI プラグイン API 仕様：
  - プラグインは TypeScript + Node.js でシンプルに書ける
  - 標準インターフェース：`async function processJournal(journal, context): Promise<result>`
  - コンテキスト：会社データ、税務テンプレート、既存分類
- 組み込み実装例（デモ）：
  - 自動摘要分類（Hono のサンプルエンドポイントで OpenAI/Claude を呼び出し）
  - 不適切な勘定科目の検出（ルールベース + LLM ハイブリッド）
  - 複合仕訳の自動提案（「給与支払い」→ 給与科目・税金・社保の分割を自動生成）

**競合との比較**:
- Puzzle/Digits: AI は「ブラックボックス」、API カスタマイズ不可
- freee: AI は既存 UI の裏側、プログラマティックアクセス不可
- Beancount: プラグインなし、Python スクリプトのみ

**当社の優位性**: プラグイン化により、ユーザーが自分たちの業界・業務に特化した AI ワークフローを構築・共有できる

---

### 1.2 市場での「パリティ」機能（表1参照）

以下は「有れば当たり前」の機能。これらがないと、ユーザーは本気で検討しない：

| 機能 | freee | MF | 弥生 | GnuCash | Beancount | ERPNext | Puzzle | 当社の最低要件 |
|------|-------|-----|------|---------|-----------|---------|--------|---------------|
| 複式簿記 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ (Phase 1 MVP) |
| 仕訳入力（UI） | ✓ | ✓ | ✓ | ✓ | △ | ✓ | ✓ | ✓ (Phase 1 MVP) |
| 仕訳検索・一覧 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ (Phase 1 MVP) |
| 試算表（Trial Balance） | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ (Phase 1 MVP) |
| 貸借対照表（BS） | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ (Phase 2) |
| 損益計算書（PL） | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ (Phase 2) |
| 複数拠点・部門管理 | ✓ | ✓ | ✓ | △ | ✗ | ✓ | ◇ | Phase 3 (多企業) |
| PDF/CSV エクスポート | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ (Phase 2) |
| モバイル対応 | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ✓ | Phase 2 |
| クラウド（SaaS） | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ✓ | ✗（当社は self-host） |
| 銀行データ同期 | ✓ | ✓ | ✓ | △ | ✗ | ✗ | ✓ | Phase 2 (外部モジュール) |
| 請求書・AP 管理 | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ◇ | Phase 2 (モジュール) |
| 従業員管理・給与 | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ✗ | Phase 2 (モジュール) |
| **AI プラグイン API** | ✗ | ✗ | ✗ | ✗ | ◇ | ✗ | ✗ | ✓ (Phase 1 MVP) 【差別化】 |
| **Self-host** | ✗ | ✗ | ✗ | ✓ | ✓ | ◇ | ✗ | ✓ (Phase 1 MVP) 【差別化】 |
| **OSS** | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | ✓ (Phase 1 MVP) 【差別化】 |

**凡例**: ✓ = 充実、△ = 部分対応、◇ = 計画中/ベータ、✗ = なし/対応予定なし

---

### 1.3 明確に「後回しにする」機能

**理由**: 競合も対応が遅い、市場規模が小さい、または当社のアーキテクチャでは不要

| 機能 | 理由 |
|------|------|
| **リアルタイム多言語対応** | Phase 1 は日本語のみ。多言語は Phase 3+ で検討。Beancount も複数言語サポートはロードマップの後方。 |
| **オンプレミス監査ログ** | 重要だが Phase 2。MF/freee も SaaS なので、監査ツール連携で補完する方がコスト効率 |
| **完全な XBRL サポート** | 税務申告は既存ツール（e-Tax, 税務署システム）で対応。連携は優先度低。 |
| **リアルタイム在庫管理** | ERPNext や Odoo の得意分野。当社は会計に集中。受注システムとの連携で対応。 |
| **決済・与信管理** | AP/AR モジュール（Phase 2）で軽量実装。重い金融機能は後回し。 |
| **国際税務計算** | 日本国内向け MVP。国際進出は Phase 4+。 |

---

## 2. 差別化 vs パリティ (Differentiate vs Achieve Parity)

### 2.1 戦略マトリクス

下表は「各機能に対してどのようなアプローチを取るか」を定義：

| 機能カテゴリ | 戦略 | 実装タイミング | 具体的アクション | 競合との位置付け |
|-------------|------|---------------|-----------------|-----------------|
| **複式簿記エンジン** | パリティ（完全性重視） | Phase 1 | Drizzle ORM で堅牢に、監査済み仕訳フロー | 全社対応・パリティ必須 |
| **AI-友好 API** | 差別化（独自性重視） | Phase 1 | LLM コンテキスト最適化、プラグイン SDK | 競合は全て閉鎖的 |
| **AI プラグイン** | 差別化（拡張性重視） | Phase 1 | TypeScript SDK + マーケットプレイス構想 | Beancount も計画中だが、まだ実装されていない |
| **セルフホスト** | 差別化（自律性重視） | Phase 1 | Docker Compose で誰でも起動、コスト削減 | OSS の中では数少ない（freee/MF と対抗） |
| **OSSとしてのオープネス** | 差別化（信頼性重視） | Phase 1 | Apache 2.0 or MIT, フォーク可能, セキュリティ監査への道 | Puzzle/Digits は対応しない |
| **日本向けチャート** | パリティ | Phase 1 | 弥生/MF/freee と同じレベルの勘定科目体系 | 国内利用者には必須 |
| **銀行同期** | パリティ | Phase 2 | 外部モジュール化、複数銀行対応 | Phase 2 で「当たり前」化 |
| **請求書・AP** | パリティ | Phase 2 | モジュール形式、自動仕訳 | 日本の SMB には期待値が高い |
| **給与計算** | パリティ | Phase 2+ | モジュール化、社保・税務テンプレート | 広範囲だが、スタートアップの必須要件は低い |
| **多企業・連結** | パリティ | Phase 3 | 会社階層、キャッシュフロー分析 | スケール時に必須 |
| **リアルタイム分析ダッシュボード** | 差別化（AI+ 活用） | Phase 3 | AI による異常検知、予測、推奨提案 | 個社の創意工夫をサポート |
| **ScalarDB 統合** | パリティ | Phase 4 | 高スループット、分散トランザクション | 大規模企業対応 |

### 2.2 優先度別ロードマップ実装計画

#### Phase 1 MVP: 「AI-first の核」を作る
**差別化の集中**:
- AI-友好 API（LLM コンテキスト最適化）
- AI プラグイン SDK（TypeScript）
- セルフホスト・Docker Compose
- OSS（ソースコード公開）

**パリティの最小実装**:
- 複式簿記（仕訳帳・勘定科目・試算表）
- REST API（フルな CRUD）
- 日本向けチャート・タックス設定
- ユーザー認証・一社単一環境

---

#### Phase 2: 「実用性の確保」
**パリティを補完**:
- 銀行データ同期（外部モジュール）
- 請求書・AP（モジュール）
- 貸借対照表・損益計算書
- PDF/CSV エクスポート
- モバイル対応

**差別化の拡張**:
- AI プラグインの実装例を 5+ 個公開（分類、検出、提案）
- プラグインマーケットプレイスの β 版

---

#### Phase 3: 「エンタープライズ対応」
**パリティを完成化**:
- 多企業・連結機能
- 給与計算・従業員管理
- 監査ログ・アクセス制御

**差別化の統合**:
- AI による異常検知（複数社の傾向から個別異常を検知）
- 予測 PL・BS（過去データから次月を予測）
- AI アシスタント UI（自然言語で質問可能）

---

#### Phase 4: 「スケール・グローバル」
**パリティを国際化**:
- ScalarDB 統合（分散トランザクション）
- 多通貨対応
- 国際税務テンプレート

**差別化の深化**:
- 業界別 AI モデル（建設業、製造業、小売向け）
- マルチテナント AI（複数社データを使った業界ベンチマーク）

---

## 3. ポジショニング・メッセージング (Positioning & Messaging)

### 3.1 競合カテゴリ別ポジショニング

#### vs 日本大手（freee, MF, 弥生）
**当社のメッセージング**:
> 「AI を既存システムの上に『貼り付ける』のではなく、AI を最初から設計に組み込んだ会計プラットフォーム。オープンソース・自社ホストだから、あなたのビジネスに合わせてカスタマイズできる。」

**具体的な差別化ポイント**:
- **SaaS ロックイン回避**: 自社ホストで、いつでも他システムへ移行可能
- **AI カスタマイズ**: プラグインで業務特化 AI を構築できる（閉鎖プラットフォームではできない）
- **コスト**: 自社ホストなので、ユーザー数が増えても追加ライセンス費用なし
- **透明性**: ソースコード公開で、監査・セキュリティレビュー可能

**ターゲットセグメント**:
- スタートアップ（成長期、SaaS 依存コストを減らしたい）
- 大手企業の子会社・部門（IT 部門が自社で管理したい）
- 会計事務所（複数顧客向けに独立したサーバーを運用したい）
- 開発チーム（API を通じてカスタム会計アプリケーションを構築したい）

---

#### vs OSS ツール（GnuCash, Hledger, Beancount）
**当社のメッセージング**:
> 「会計の複雑さを知るクルーが作った、モダン・スケーラブルな会計 OS。だから中小企業から上場企業まで対応できる。」

**具体的な差別化ポイント**:
- **スケーラビリティ**: PostgreSQL + Docker なので、数万件の仕訳もサクサク（GnuCash は GUI で遅い）
- **AI 統合**: Beancount は LLM-first を目指すが、Python・単一ユーザー。当社は TypeScript、分散対応
- **UI/UX**: GnuCash は 20 年古い。当社は React + Web UI で現代的
- **企業対応**: 複数拠点・多企業・監査ログは OSS では手薄
- **API-first**: 既存の ERP/CRM と連携しやすい

**ターゲットセグメント**:
- OSS 愛好者（完全なコード透視性、フォーク可能）
- 開発者（API を使ってカスタムアプリを作りたい）
- GnuCash/Hledger からの乗り換え志向ユーザー（成長に伴い大人っぽい機能が必要）

---

#### vs AI-first スタートアップ（Puzzle, Digits, Vic.ai, Stampli）
**当社のメッセージング**:
> 「US Venture から資金を受けた AI-会計スタートアップは、使い勝手は良いが、閉鎖的で高い。当社は、同じテクノロジーをオープンソースで、あなたのサーバーで、自分たちでコントロールできる形で提供する。」

**具体的な差別化ポイント**:
- **オープネス**: Puzzle/Digits のソースは非公開。当社は全て公開
- **自主性**: クラウドベンダーロックイン回避、データ主権確保
- **コスト**: SaaS 月額 vs self-host（初期構築コストはあるが、長期は有利）
- **カスタマイズ**: プラグインで自分たちの業界向けカスタム AI を作成可能
- **統合**: 既存システムとの REST API 連携が容易

**ターゲットセグメント**:
- 中堅企業（Puzzle/Digits の月額コストが合わない）
- SaaS アレルギーのある企業（金融機関、大手企業）
- IT リテラシーの高い CFO・経理マネージャー（「外注」より「自社構築」志向）

---

### 3.2 キーメッセージ（3 層構造）

#### Level 1: エレベーターピッチ（15 秒）
> 「会計の AI 時代へ。オープンソース、自社ホスト可能、拡張可能な会計プラットフォーム。」

#### Level 2: 企業向けスピッチ（1 分）
> 「複式簿記の複雑さは変わらない。でも AI の時間だ。既存ツール（freee, MF）は AI を後付けしている。当社は、AI を最初から設計に組み込んだ。オープンソースで自社ホストできるから、あなたのビジネスに合わせてカスタマイズできる。自動分類から業界別予測まで、プラグインで自由に拡張。」

#### Level 3: 開発者向けスピッチ（3 分）
> 「REST API と TypeScript SDK で、AI プラグインを簡単に作成・デプロイできるプラットフォーム。日本の複式簿記ルール（勘定科目、税務）を基盤に、OpenAI/Claude/Gemini を組み込める。GnuCash や Hledger より堅牢でスケーラブル。Puzzle/Digits より透明で、安い。」

---

### 3.3 競合との直接比較メッセージ

**vs freee/MF: 「AI は外付けではなく、本体設計」**
- freee: AI で「提案」を出すが、会計エンジンは 15 年前のまま
- 当社: 仕訳から試算表まで、AI が最初から組み込まれている

**vs GnuCash/Hledger: 「エンタープライズ対応の OSS」**
- GnuCash: UI が古い、単一ユーザー、拡張性低
- 当社: 複数部門・複数企業対応、API-first, モダン UI

**vs Beancount: 「スケーラブルなLLM-first 会計」**
- Beancount: Python, 単一ユーザー, LLM 統合はまだ実装されていない
- 当社: TypeScript, マルチテナント, AI プラグイン SDK が Phase 1 で実装される

**vs Puzzle/Digits: 「オープンで、安くて、自分でコントロール」**
- Puzzle/Digits: 月額$299-$999, クラウド固定, 機能制限（AP/AR に特化）
- 当社: self-host, プラグインで無限拡張, ソースコード公開

---

## 4. 開発ロードマップへの反映 (Roadmap Implications)

### 4.1 Phase 1 MVP: 競合分析からの妥当性検証

**検証結果: Phase 1 の現在の設計は戦略的に妥当**

| Phase 1 要素 | 競合分析での位置付け | 実装判定 |
|------------|--------------|--------|
| **単一企業対応** | 全ての競合が対応。表1 では「パリティ必須」だが、SaaS 個別テナント = self-host 単一企業と同等 | ✓ 正当 |
| **仕訳 CRUD + REST API** | GnuCash, Beancount, Hledger, Puzzle も全て対応。「最小パリティ」 | ✓ 正当 |
| **日本向けチャート** | freee/MF/弥生 の必須要件。OSS で対応は GnuCash/Hledger は限定的。Phase 1 での実装は必須 | ✓ 必須 |
| **AI-friendly JSON API** | 表1 で「当社独自」。Beancount, Hledger は考慮なし。Puzzle/Digits は API 限定。当社は完全公開 | ✓ 差別化 |
| **AI プラグイン SDK** | 表1 で「当社独自」。Odoo/ERPNext は拡張可能だが「AI に最適化」されていない。Beancount も未実装 | ✓ 差別化 |
| **試算表レポート** | Puzzle は未対応。freee/MF で「必須」。Phase 1 に含めるべき | ✓ 推奨追加 |
| **セルフホスト** | GnuCash, Hledger, Beancount, Odoo は対応。自社の最大差別化軸 | ✓ 正当 |
| **OSS** | GnuCash, Hledger, Beancount, ERPNext, Odoo で「当たり前」。Puzzle/Digits は非公開。差別化必須 | ✓ 正当 |

**結論**: Phase 1 MVP は競合分析と一致している。ただし以下の追加が推奨される：

---

### 4.2 Phase 1 への推奨追加事項

#### 1. **試算表（Trial Balance）レポートを Phase 1 に含める**
**理由**:
- 全ての競合が対応
- Puzzle さえも「将来提供」なので、当社が先行するチャンス
- 実装は簡単（仕訳テーブルの集計）
- 日本の経理は「試算表が第一」という文化

**工数**: 2-3 日（Drizzle ORM でのクエリ + REST エンドポイント）

**実装例**:
```
GET /api/trial-balance?date=2024-12-31
Response:
{
  "period": "2024-12-31",
  "accounts": [
    { "code": "1000", "name": "現金", "debit": 500000, "credit": 0, "balance": 500000 },
    { "code": "1200", "name": "預金", "debit": 1500000, "credit": 200000, "balance": 1300000 },
    ...
  ],
  "total_debit": 3000000,
  "total_credit": 3000000
}
```

---

#### 2. **AI プラグイン SDK の実装例を最低 3 つ組み込む**
**理由**:
- 「プラグイン対応」の説得力が高まる
- ユーザーが「どう使うのか」を理解しやすい
- マーケットプレイスへの道が見える

**実装例**:
1. **自動摘要分類** (Auto-categorize): OpenAI の embeddings で類似仕訳を検索、自動科目提案
2. **不正検知** (Anomaly Detection): 過去データから外れ値を LLM で説明
3. **複合仕訳提案** (Split Transaction Suggestion): 「給与支払い」の自然言語入力 → 給与+税金+社保の自動分割

**工数**: 1 プラグインあたり 2-3 日（サンプルコード + ドキュメント）

**メリット**:
- GitHub で公開デモ
- 営業資料での「AI 使用例」を具体化
- コミュニティ開発を鼓舞

---

#### 3. **基本的なユーザー権限管理を Phase 1 に含める**
**理由**:
- 複数ユーザーでの test/demo に必須
- Puzzle/Digits/freee も対応
- self-host の「企業向け」感を出す

**最小実装**:
- ユーザー/パスワード認証（JWT）
- Role: Admin / Viewer / Editor
- 監査ログ（誰が何を いつ操作したか）

**工数**: 3-4 日（Hono のミドルウェア + PostgreSQL roles table）

---

### 4.3 Phase 2 への加速化提案

#### 推奨：銀行同期と請求書は「優先度 A」に格上げ

**理由**（競合分析より）:
- 表1: freee/MF/弥生 は全て「銀行同期」対応
- Phase 2 で「遅れる」と、「古いツール」というレッテルが貼られやすい
- 銀行同期がないと、日本の SMB は「これでいい」と判断しない

**提案スケジュール**:
- Phase 1.5（MVP リリース後 3 ヶ月）: 銀行同期モジュール（Japanese Banks API + Plaid ライクな抽象化）
- Phase 2 早期（6 ヶ月後）: 請求書・AP モジュール

---

### 4.4 Phase 3 への示唆：AI をコア差別化に

**理由**:
- Phase 1-2 で「パリティ」を確保すると、競合も同じ機能を追加し始める
- Phase 3 で「差別化」を深掘りしないと、単なる「OSS freee」になる

**提案**:
- **予測会計**: 複数社のデータから「来月の売上/原価」を LLM + 統計で予測
- **異常検知**: 業界比率からの外れ値を自動検知
- **自然言語 UI**: 「9 月の売上はいくら？」という質問に AI が答える
- **業界別ベンチマーク**: ERPNext/Odoo にはない「当社が個性を発揮する領域」

---

### 4.5 Phase 4: ScalarDB 統合の戦略的再検討

**競合分析からの示唆**:
- Table 1: 「高スケーラビリティ」を求めるユーザーは少数
- ERPNext/Odoo はシングルDB（PostgreSQL）で十分対応
- ScalarDB は「大規模マルチテナント」向け

**提案**:
- **Phase 4 へ据え置き（当初計画通り）**
- ただし Phase 3 で「マルチテナント可能性」を検証
- Phase 3 末で「ScalarDB への移行パス」をドキュメント化

---

## 5. モニタリング計画 (Monitoring Plan)

### 5.1 競合ウォッチの体系化

#### 対象 A: 日本大手（freee, MF, 弥生）- 月 1 回レビュー

**ウォッチポイント**:
| 信号 | 調査方法 | 頻度 | 対応トリガー |
|------|--------|------|----------|
| 新機能リリース（特に AI） | Press release, Twitter, ユーザーフォーラム | 毎月 | 当社の類似機能実装加速の判断 |
| 価格改定 | 公式サイト、既存ユーザーの声 | 3 ヶ月 | SaaS → self-host への顧客シフト予測 |
| 上場/資金調達 | CrunchBase, 日本経済新聞 | 6 ヶ月 | 長期競争力への危機感評価 |
| API/プラットフォーム政策 | Developer blog | 月 1 | API 閉鎖の動き（ロックイン強化）を検知 |
| 離職者/採用活動 | LinkedIn, 会社 HP キャリア欄 | 6 ヶ月 | 経営方針転換（AI シフト、人員削減）の兆候 |

**情報源**:
- freee: https://freee.co.jp/news (公式) + Twitter @freee_jp
- MF: https://moneyforward.com/news + 月刊記事
- 弥生: https://www.yayoi-kk.co.jp + IR 情報

**リスク評価**:
- freee が「AI プラグイン API」を発表 → 「差別化の最大脅威」として即座に対応
- 弥生が「self-host オプション」を発表 → 当社の「唯一の強み」が揺らぐ

---

#### 対象 B: OSS ツール（Beancount, GnuCash, Hledger） - 月 1 回レビュー

**ウォッチポイント**:
| 信号 | 調査方法 | 頻度 | 対応トリガー |
|------|--------|------|----------|
| **Beancount v3 の LLM 統合進度** | GitHub リポジトリ (Issues/PRs) | 2 週間 | 最大の脅威。実装されたら当社設計を再検討 |
| **GnuCash の UI 近代化** | Release notes + GitHub | 月 1 | まれだが、進行中なら監視強化 |
| **Hledger の PL/BS サポート拡張** | CHANGELOG + GitHub Discussions | 月 1 | 既に提供中だが、完成度向上なら注視 |
| **ERPNext/Odoo の AI 組み込み** | 公式ブログ + Release notes | 3 ヶ月 | 「総合 ERP + AI」の脅威度上昇 |
| **GitHub Stars/フォーク数** | GitHub Analytics | 3 ヶ月 | コミュニティ規模の変化を量的に追跡 |

**情報源**:
- Beancount: https://github.com/jbms/beancount (main), https://github.com/jbms/beancount/discussions (v3 LLM)
- GnuCash: https://github.com/gnucash/gnucash (main)
- Hledger: https://github.com/simonmichael/hledger + https://hledger.org/news
- Odoo: https://www.odoo.com/blog + GitHub releases

**リスク評価**:
- Beancount v3 で「LLM Native」が実装される → 当社の「AI-first」が同列になる可能性。ただし Beancount は Python・単一ユーザーなので、enterprise segment では差別化は保たれる
- GnuCash が「モダン UI」を提供 → 小規模ユーザーの流出リスク。ただし GnuCash は Desktop-only なので、web/mobile では追いつけない

---

#### 対象 C: AI-first スタートアップ（Puzzle, Digits, Vic.ai, Stampli） - 四半期ごとレビュー

**ウォッチポイント**:
| 信号 | 調査方法 | 頻度 | 対応トリガー |
|------|--------|------|----------|
| **資金調達ラウンド** | CrunchBase, TechCrunch, PitchBook | 月 1 | 成長スピード、進出地域（日本への脅威度） |
| **新機能リリース（特に PL/BS）** | Product Hunt, 公式ブログ | 月 1 | 当社の「最小パリティ」実装が追い抜かれないか確認 |
| **日本進出の兆候** | LinkedIn 採用, ニュースリリース | 月 1 | 最大脅威: US VC の日本市場侵出 |
| **API 公開 / カスタマイズ対応** | Docs site, GitHub | 3 ヶ月 | 当社の「プラグイン差別化」が無効化されないか確認 |
| **価格体系変更** | 公式サイト | 月 1 | 安くなった = 日本進出のシグナル |

**情報源**:
- Puzzle: https://www.puzzle.tech/ + LinkedIn (@PuzzleAI) + Twitter
- Digits: https://www.digitsapp.com/ + CrunchBase
- Vic.ai: https://vic.ai/ + Crunchbase
- Stampli: https://www.stampli.com/ + G2 reviews

**リスク評価**:
- **最大脅威**: Puzzle/Digits が日本進出し、SaaS 月額 $500 で請求書/銀行同期を売り出す
  - 対応策: Phase 2 で「銀行同期 + 請求書」を実装、self-host コスト優位性をアピール
- **次位脅威**: Puzzle が「OSS 版」を提供し始める
  - 対応策: 当社が「完全 OSS」の実績を先行して積み上げる（採用事例、コミュニティ）

---

### 5.2 日本市場の特定シグナル

#### プレスリリース・ニュース監視

**毎月確認**:
- TechCrunch Japan, Startup Times（会計スタートアップの資金調達）
- 日本経済新聞（IT、会計税務カテゴリ）
- JOGA（Japanese Open Source Group Activity）

**検索キーワード**:
- 「会計 + AI」
- 「簿記 + 自動化」
- 「会計 SaaS」
- 「自計化」

---

#### ユーザーコミュニティ監視

**月 1 回**:
- Twitter: #会計 #簿記 #会計AI #freee競合 を監視
- Reddit r/accounting (日本関連スレ)
- Qiita (エンジニア向けの会計 OSS 話題)
- GitHub Discussions (Beancount, GnuCash)

**検索対象**:
- 「freee 高い」「乗り換え」「自社ホスト」→ ユーザーペイン
- 「AI 自動分類」→ ユーザーニーズ
- 「Beancount 使い始めた」→ OSS への流入

---

#### 採用・投資家シグナル

**四半期ごと**:
- CrunchBase での competitors の資金調達ニュース
- LinkedIn で「Puzzle 日本オフィス採用」などのシグナル
- AngelList で日本向け会計スタートアップの新規登録

---

### 5.3 自社パフォーマンス指標との比較

**月ごとに以下を比較**:

| 指標 | freee | MF | 弥生 | Puzzle | GnuCash | Hledger | 当社目標 |
|------|-------|-----|------|--------|---------|---------|--------|
| GitHub Stars | N/A | N/A | N/A | N/A | 20K | 8K | Phase 1: 500; Phase 2: 2K; Phase 3: 5K |
| Monthly Users (推定) | 100K+ | 50K+ | 80K+ | 5K | 50K | 30K | Phase 1: 100; Phase 2: 1K; Phase 3: 10K |
| API Usage (DAU) | 不明 | 不明 | 不明 | 不明 | 不明 | 不明 | Phase 1: 10; Phase 2: 100; Phase 3: 1K |
| Developer Ecosystem | No | No | No | No | Yes (Limited) | Yes (Limited) | Phase 1: 1-2 plugins; Phase 2: 10+; Phase 3: 100+ |
| Median Time-to-Value | 1 day | 1 day | 1 day | 1 week | 2 weeks | 3 weeks | Phase 1: 2 days; Phase 2: 1 day |

**解釈**:
- GitHub Stars は「信頼性」「コミュニティサイズ」の目安
- API Usage は「開発者エコシステム成熟度」の目安
- Time-to-Value は「ユーザー満足度」の目安

---

### 5.4 アラート体系（対応方針）

| 信号 | 重大度 | 対応方針 | 責任者 |
|------|--------|--------|--------|
| **freee が「AI プラグイン API」を発表** | Critical | 緊急会議。当社の差別化軸を再定義。ソースコード公開度合いを強調。Phase 1.5 で「プラグインマーケットプレイス」加速 | Product + 経営 |
| **Beancount v3 LLM 統合が production ready** | Critical | 当社設計（TypeScript, multi-user, API）の強みを再度強調。Beancount は Python・単一ユーザーの制約を示す。ドキュメント再編成 | Product + 営業 |
| **Puzzle が日本に進出、月額 $500 で提供開始** | High | Phase 2 加速（銀行同期 + 請求書）。self-host コスト対比を試算・公開。ユーザー事例の収集 | 経営 + 営業 |
| **Odoo/ERPNext が「統合会計 + AI」機能を発表** | High | 「Vertical AI」の強さ（業種別）を当社が提供できるか検討。Phase 3 での「業界別 AI」を加速か検討 | Product |
| **当社 GitHub Stars が 500 を超えない（Phase 1 終了後）** | Medium | コミュニティ戦略の再検討。ドキュメント、デモ、チュートリアル、ビデオの強化 | 営業 + Community |
| **GnuCash が「Web UI」「REST API」を発表** | Medium | 差別化「エンタープライズ機能」（複数部門、監査ログ、スケール）を強調。小規模層は失うかもしれません。 | Product |

---

### 5.5 四半期ごとの競合レビュー会議

**実施方法**:
- 毎四半期末（3月/6月/9月/12月）に経営・プロダクト・営業で 1 時間の会議
- 競合の動向、ユーザーペイン、市場機会を議論
- ロードマップの優先度変更を判断

**議題テンプレート**:
1. freee/MF/弥生の新機能 → 当社への脅威度を評価
2. Beancount/GnuCash の進捗 → LLM 統合、UI の進行状況
3. Puzzle/Digits の動き → 資金調達、日本進出の兆候
4. 当社の進捗 → 目標達成度、ユーザーフィードバック
5. 次四半期の優先度決定 → ロードマップ修正

---

## 6. 戦略的まとめ (Executive Summary)

### 6.1 核心：「差別化軸の選択と集中」

当社の競争優位は以下の **3 点に集約される**：

1. **AI を最初から組み込む** (Beancount は計画中、freee/MF/弥生は後付け)
2. **完全なオープンソース** (Puzzle/Digits は非公開、freee/MF は SaaS)
3. **self-host による自主性・透明性** (OSS 競合も対応するが、UI/UX で当社が先行)

これらを Phase 1 MVP で完成させることが、中長期の市場ポジション確保の鍵。

---

### 6.2 「パリティ」の最小化原則

- 複式簿記、仕訳管理、試算表は「当たり前」。ここで差別化はできない。
- Phase 1 では **パリティの 70% + 差別化の 100%** を目指す（全機能実装ではなく）
- 銀行同期、請求書、給与は Phase 2+ で追加。Phase 1 で過度に詰め込むと、差別化が曖昧になる。

---

### 6.3 ロードマップの確信

| Phase | 戦略テーマ | 競合比較での位置付け |
|-------|----------|-----------------|
| **Phase 1** | AI-first + OSS + Self-host の基盤構築 | Beancount を 3-6 ヶ月先行、freee/MF の API を上回る |
| **Phase 2** | 実用性の確保（銀行・請求書） | Puzzle/Digits との機能対等化（ただし自由度で勝利） |
| **Phase 3** | AI による差別化の深化（予測・分析） | Odoo/ERPNext との機能統合競争は避け、「AI+ Japan」に特化 |
| **Phase 4** | グローバル・スケール対応 | 国際会計基準対応、多言語 AI。ここで初めて freee/MF との国際競争 |

---

### 6.4 最優先実行項目

**今月（MVP 設計フェーズ）**:
- [ ] 試算表レポート機能を Phase 1 MVP に追加
- [ ] AI プラグイン SDK の 3 つの実装例を具体化
- [ ] ユーザー権限管理の最小仕様を定義

**Phase 1 リリース後**:
- [ ] GitHub で OSS 公開、PR 受け入れ態勢を整備
- [ ] Beancount, GnuCash ユーザー向けの「乗り換えガイド」作成
- [ ] 月 1 の競合ウォッチシステムの運用開始

---

## 付録 A. 競合機能マトリクス（詳細版）

[表1 は Section 2.2 を参照]

---

## 付録 B. 監視対象競合の詳細プロフィール

### B1. freee 株式会社

| 項目 | 情報 |
|------|------|
| 設立 | 2012 年 |
| 本社 | 東京 |
| 上場 | 東証 1 部（4443） |
| 主要製品 | freee 会計、freee 人事労務、freee 給与計算 |
| ユーザー数 | 100K+ |
| 資金調達 | Series E + IPO（500M USD + 想定） |
| 戦略 | SaaS 統合、中小企業×スモールビジネス向け、AI 後付け |
| 脅威度 | ★★★★★ (最大。市場シェア、資金力、ブランド力) |
| 対抗戦略 | Self-host + OSS + API 公開度で差別化、「より安い」「より自由」をメッセージ |

### B2. Beancount (OSS)

| 項目 | 情報 |
|------|------|
| 開始 | 2008 年 |
| 主要開発者 | Martin Blais |
| テクノロジー | Python, CLI-first, Plain text |
| v3 計画 | LLM-native, タイムシリーズ分析 |
| ユーザー層 | エンジニア、個人事業主 |
| 脅威度 | ★★★★☆ (高。v3 LLM 統合が実装されたら脅威度最大化) |
| 対抗戦略 | TypeScript/Web UI で UX で勝つ。マルチユーザー対応。Enterprise feature（監査ログ、権限管理）|

### B3. Puzzle

| 項目 | 情報 |
|------|------|
| 設立 | 2021 年 |
| 本社 | US (San Francisco) |
| 資金調達 | Series B $40M (2023) |
| 主要製品 | AP Automation (請求書処理自動化) |
| テクノロジー | AI + RPA, SaaS のみ |
| 日本進出 | 未確認（2024 年時点） |
| 脅威度 | ★★★☆☆ (中。AI-first だが機能が限定的。日本進出時に上昇) |
| 対抗戦略 | 「総合会計」で Puzzle の AP-only を上回る。Self-host で「ロックイン回避」をメッセージ |

---

## 付録 C. ユースケース別の推奨ツール

### スタートアップ（シード～シリーズ A）
- **第一選択肢**: freee（UI が簡単、銀行連携が便利）
- **代替選択肢**: 当社 Phase 1 MVP + 社内開発チーム（コストと自由度で優位）

### 中小企業（売上 1-10 億円）
- **第一選択肢**: freee / MF（十分な機能、導入実績）
- **代替選択肢**: 当社 Phase 2（銀行同期 + 請求書が揃った後）

### 中堅企業（売上 10-100 億円）
- **第一選択肢**: 弥生、または ERPNext/Odoo （複数拠点、複雑な要件に対応）
- **代替選択肢**: 当社 Phase 3+ （AI + 多企業機能が揃った後）

### エンジニア・開発チーム
- **第一選択肢**: Beancount / Hledger （自由度、API）
- **代替選択肢**: 当社 Phase 1+ （Web UI + AI プラグイン SDK で UX を改善）

### IT リテラシー高い企業（金融、大手）
- **第一選択肢**: 自社開発 / ERP カスタマイズ
- **代替選択肢**: 当社 Phase 2+ （API-first、カスタマイズ可能）

---

## 付録 D. 市場規模推定

### 日本の会計ソフト市場
- **市場規模**: 1,000-1,500 億円 / 年（2023 年）
- **成長率**: 年率 5-10%（SaaS への移行）
- **主要企業シェア**: freee 30%, MF 35%, 弥生 25%, その他 10%

### AI-first スタートアップの市場機会
- **グローバル AP Automation**: $30B+ (2030 年見通し)
- **日本向けの AI 会計**: 推定 $500M-$1B (未開拓)
- **当社のポテンシャル**: 日本市場の 5-10% を獲得 = $25-100M ARR (5 年目)

---

## 付録 E. リスク評価と対応

### 技術リスク

| リスク | 発生確度 | インパクト | 対応策 |
|--------|--------|----------|--------|
| Beancount v3 LLM が Phase 1 より先に提供開始 | Medium | High | 当社は「スケール」「Enterprise」で差別化。Beancount ユーザーの「次」として位置付け |
| 日本大手が「AI プラグイン API」を発表 | Low | High | 「完全公開」「フォーク可能」「SaaS ロックイン回避」で対抗 |
| PostgreSQL の制限に直面（Phase 3） | Low | Medium | ScalarDB への移行を予定通り Phase 4 で実施。移行パスを早期に確保 |

### 市場リスク

| リスク | 発生確度 | インパクト | 対応策 |
|--------|--------|----------|--------|
| Puzzle/Digits が日本進出、月額 $500 で展開 | Medium | High | Phase 2 で銀行+請求書を急加速。Self-host コスト試算を公開 |
| freee が SaaS 月額を安くし、OSS 層にも進出 | Low | Medium | 「透明性」「カスタマイズ自由度」で一線を引く。Enterprise segment を狙う |
| GnuCash が Web UI を実装 | Very Low | Low | 高度な UI が不可欠なら、React 投資を加速。ただし GnuCash は Desktop-first の伝統が強い |

### 組織リスク

| リスク | 発生確度 | インパクト | 対応策 |
|--------|--------|----------|--------|
| 開発チームの流出（talented engineers） | Medium | High | Early engineer rewards (equity), 裁量と成長機会の提供 |
| コミュニティの離散（GitHub Star 伸びず） | Medium | Medium | PR 受け入れ、ドキュメント、ビデオチュートリアルの充実 |
| 資金調達の失敗 | Low | High | Phase 1 MVP を「投資家プルーフ」として磨く。ユーザー数、GitHub Star を重視 |

---

## 付録 F. 参考資料・リンク集

### 競合ツール
- freee: https://www.freee.co.jp/
- MF: https://moneyforward.com/
- 弥生: https://www.yayoi-kk.co.jp/
- Beancount: https://beancount.github.io/
- GnuCash: https://www.gnucash.org/
- Hledger: https://hledger.org/
- ERPNext: https://erpnext.com/
- Odoo: https://www.odoo.com/
- Puzzle: https://www.puzzle.tech/
- Digits: https://www.digitsapp.com/

### 市場調査
- CrunchBase: https://www.crunchbase.com/
- PitchBook: https://pitchbook.com/
- G2: https://www.g2.com/ (会計ソフト比較)
- Capterra: https://www.capterra.com/

### 技術リソース
- Beancount GitHub: https://github.com/jbms/beancount
- GnuCash GitHub: https://github.com/gnucash/gnucash
- Hledger GitHub: https://github.com/simonmichael/hledger

---

**ドキュメント作成日**: 2024 年 [月日]
**版**: 1.0
**次回レビュー**: 3 ヶ月後 (Phase 1 MVP 後)
