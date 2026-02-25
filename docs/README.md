# ドキュメント

> AIファースト会計エコシステム — ドキュメント一覧

本リポジトリのドキュメントは [Diataxis](https://diataxis.fr/) フレームワークに基づき、
**Getting Started / Explanation / Requirements / Reference / Development** の 5 カテゴリで構成されています。

---

## 信頼できる唯一の情報源（SSOT）

重複を避けるため、以下のトピックは正のドキュメントを 1 つだけ持ちます。
他のドキュメントで言及する場合はリンクで参照してください。

| トピック | 正のドキュメント | 他での扱い |
|---------|-----------------|-----------|
| DB スキーマ | [04_reference/02_database-design.md](04_reference/02_database-design.md) | リンク参照のみ |
| API 仕様 | [03_requirements/04_functional-requirements.md](03_requirements/04_functional-requirements.md) | リンク参照のみ |
| バリデーション | [04_reference/04_validation-rules.md](04_reference/04_validation-rules.md) | リンク参照のみ |
| プラグイン IF | [04_reference/03_plugin-sdk.md](04_reference/03_plugin-sdk.md) | リンク参照のみ |

---

## カテゴリ

### Getting Started（導入）

> 初めて触る人がローカル環境で仕訳を 1 件作成するまで。

| ファイル | 内容 |
|---------|------|
| [01_quick-start.md](01_getting-started/01_quick-start.md) | Docker Compose で起動し API を叩くまでの最短手順 |
| [02_configuration.md](01_getting-started/02_configuration.md) | 環境変数・JWT 鍵・DB 接続の設定リファレンス |
| [03_first-journal.md](01_getting-started/03_first-journal.md) | 仕訳の作成・確定・取消を実際に試すチュートリアル |

### Explanation（コンセプト・設計思想）

> なぜこのように設計したのかを理解するための背景資料。

| ファイル | 内容 |
|---------|------|
| [01_system-concept.md](02_explanation/01_system-concept.md) | プロジェクトのビジョン・4 層アーキテクチャ・ロードマップ |
| [02_architecture.md](02_explanation/02_architecture.md) | レイヤー構造・モジュール分割・インフラ構成 |
| [03_ai-design.md](02_explanation/03_ai-design.md) | AI の 3 つの役割・プロバイダ抽象化・プライバシー設計 |
| [04_competitive-analysis.md](02_explanation/04_competitive-analysis.md) | 既存会計ソフトとの比較分析 |

### Requirements（要件定義）

> 何を作るのかを定義した仕様書群。

| ファイル | 内容 |
|---------|------|
| [01_business-requirements.md](03_requirements/01_business-requirements.md) | 業務要件 31 件とギャップ分析（G-1〜G-10） |
| [02_business-flows.md](03_requirements/02_business-flows.md) | 業務フロー 17 件（BF-01〜BF-17） |
| [03_use-cases.md](03_requirements/03_use-cases.md) | ユースケース 39 件（UC-01〜UC-39） |
| [04_functional-requirements.md](03_requirements/04_functional-requirements.md) | 機能要件・API エンドポイント仕様 **（SSOT）** |
| [05_system-requirements.md](03_requirements/05_system-requirements.md) | 非機能要件・インフラ・セキュリティ・JWT 設計 |

### Reference（技術リファレンス）

> 開発時に引くための正確な定義集。

| ファイル | 内容 |
|---------|------|
| [01_api-reference.md](04_reference/01_api-reference.md) | API エンドポイント早見表（メソッド・パス・認可） |
| [02_database-design.md](04_reference/02_database-design.md) | DB 設計 — テーブル・ビュー・トリガー **（SSOT）** |
| [03_plugin-sdk.md](04_reference/03_plugin-sdk.md) | プラグイン SDK インターフェース定義 **（SSOT）** |
| [04_validation-rules.md](04_reference/04_validation-rules.md) | バリデーションルール一覧 **（SSOT）** |

### Development（開発者向け）

> コントリビュータ向けの開発ガイドと計画。

| ファイル | 内容 |
|---------|------|
| [01_development-guide.md](05_development/01_development-guide.md) | ローカル開発環境構築・コーディング規約・PR ルール |
| [02_development-plan.md](05_development/02_development-plan.md) | フェーズ別開発計画とマイルストーン |
| [03_testing-guide.md](05_development/03_testing-guide.md) | テスト戦略・カバレッジ目標・CI パイプライン |

---

## ドキュメント追加・更新のルール

1. **SSOT を守る** — 上記テーブルの「正のドキュメント」に定義がある内容は、他のファイルではリンクで参照する。
2. **カテゴリに従う** — 新しいドキュメントは適切なカテゴリディレクトリに配置する。
3. **連番を維持する** — ファイル名は `NN_kebab-case.md` の形式で、カテゴリ内の連番を付与する。
4. **この README を更新する** — ドキュメントを追加・削除したら、このファイルのテーブルも合わせて更新する。
