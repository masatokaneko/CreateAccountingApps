# 環境設定ガイド

環境変数、JWT認証、AIプロバイダ、MinIOなどの設定方法を説明します。

---

## 環境変数の設定方法

プロジェクトルートの `.env` ファイルで環境変数を管理します。`.env.example` をコピーして作成してください。

```bash
cp .env.example .env
```

環境変数は起動時に Zod スキーマ（`packages/core/src/config/env.ts`）でバリデーションされます。不正な値があるとサーバーは起動せず、エラー内容がコンソールに表示されます。

---

## 環境変数一覧

### データベース

| 変数名 | 説明 | デフォルト値 | 必須/任意 |
|--------|------|-------------|----------|
| `DATABASE_URL` | PostgreSQL 接続文字列 | ― | 必須 |

`.env.example` のデフォルト値:

```
DATABASE_URL=postgres://accounting:accounting_dev@localhost:5433/accounting
```

> Docker Compose のデフォルト設定に合わせてあります。変更する場合は `docker-compose.yml` の設定も合わせて修正してください。

### MinIO（S3互換オブジェクトストレージ）

| 変数名 | 説明 | デフォルト値 | 必須/任意 |
|--------|------|-------------|----------|
| `MINIO_ENDPOINT` | MinIO エンドポイント URL | ― | 必須 |
| `MINIO_ACCESS_KEY` | MinIO アクセスキー | ― | 必須 |
| `MINIO_SECRET_KEY` | MinIO シークレットキー | ― | 必須 |
| `MINIO_BUCKET` | バケット名 | `documents` | 任意 |

`.env.example` のデフォルト値:

```
MINIO_ENDPOINT=http://localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=documents
```

### JWT 認証

| 変数名 | 説明 | デフォルト値 | 必須/任意 |
|--------|------|-------------|----------|
| `JWT_PRIVATE_KEY_PATH` | RS256 秘密鍵のファイルパス | ― | 必須 |
| `JWT_PUBLIC_KEY_PATH` | RS256 公開鍵のファイルパス | ― | 必須 |
| `JWT_ISSUER` | JWT の発行者（iss クレーム） | `accounting-api` | 任意 |
| `JWT_ACCESS_TOKEN_EXPIRES_IN` | アクセストークンの有効期限 | `15m` | 任意 |
| `JWT_REFRESH_TOKEN_EXPIRES_IN` | リフレッシュトークンの有効期限 | `7d` | 任意 |

### サーバー

| 変数名 | 説明 | デフォルト値 | 必須/任意 |
|--------|------|-------------|----------|
| `PORT` | API サーバーのポート番号 | `3000` | 任意 |
| `NODE_ENV` | 実行環境 (`development` / `production` / `test`) | `development` | 任意 |
| `CORS_ORIGIN` | 許可するオリジン（Web UI の URL） | `http://localhost:5173` | 任意 |

### レートリミット

| 変数名 | 説明 | デフォルト値 | 必須/任意 |
|--------|------|-------------|----------|
| `RATE_LIMIT_MAX` | ウィンドウ内の最大リクエスト数 | `100` | 任意 |
| `RATE_LIMIT_WINDOW_MS` | レートリミットのウィンドウ（ミリ秒） | `60000` | 任意 |

### AI プロバイダ

| 変数名 | 説明 | デフォルト値 | 必須/任意 |
|--------|------|-------------|----------|
| `AI_PROVIDER` | 使用する AI プロバイダ (`anthropic` / `openai` / `none`) | `anthropic` | 任意 |
| `ANTHROPIC_API_KEY` | Anthropic API キー | ― | 任意 (*) |
| `AI_MODEL` | 使用する AI モデル名 | `claude-sonnet-4-5-20250929` | 任意 |

> (*) `AI_PROVIDER=anthropic` の場合は実質必須です。AI 機能を使わない場合は `AI_PROVIDER=none` に設定してください。

### 会計期間

| 変数名 | 説明 | デフォルト値 | 必須/任意 |
|--------|------|-------------|----------|
| `CLOSED_PERIODS` | 締め済み会計期間（カンマ区切り、`YYYY-MM` 形式） | `""` (空) | 任意 |

例: `CLOSED_PERIODS=2024-01,2024-02,2024-03`

締め済み期間に対する仕訳の作成・変更は拒否されます。

### 初期管理者

| 変数名 | 説明 | デフォルト値 | 必須/任意 |
|--------|------|-------------|----------|
| `ADMIN_EMAIL` | シード時の管理者メールアドレス | ― | 任意 |
| `ADMIN_PASSWORD` | シード時の管理者パスワード（8文字以上） | ― | 任意 |

> これらは `db:seed` 実行時のみ使用されます。

---

## JWT 鍵ペアの生成手順

本システムは JWT の署名アルゴリズムに RS256（RSA + SHA-256）を使用します。公開鍵/秘密鍵のペアが必要です。

### 開発環境用

```bash
# 秘密鍵を生成（2048ビット）
mkdir -p keys
openssl genrsa -out keys/private.pem 2048

# 秘密鍵から公開鍵を導出
openssl rsa -in keys/private.pem -pubout -out keys/public.pem
```

`.env` に以下を設定します。

```
JWT_PRIVATE_KEY_PATH=./keys/private.pem
JWT_PUBLIC_KEY_PATH=./keys/public.pem
```

### 本番環境用（4096ビット推奨）

```bash
openssl genrsa -out /etc/accounting/private.pem 4096
openssl rsa -in /etc/accounting/private.pem -pubout -out /etc/accounting/public.pem

# ファイル権限を制限
chmod 600 /etc/accounting/private.pem
chmod 644 /etc/accounting/public.pem
```

> **重要**: 秘密鍵は Git にコミットしないでください。`.gitignore` に `keys/` が含まれていることを確認してください。

### 鍵の検証

```bash
# 秘密鍵の情報を表示
openssl rsa -in keys/private.pem -check -noout

# 公開鍵の情報を表示
openssl rsa -pubin -in keys/public.pem -text -noout
```

---

## AI プロバイダの設定

AI 仕訳提案機能（`/ai/suggest`）を使用するには、AI プロバイダの設定が必要です。

### Anthropic（デフォルト）

```
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-xxxxx
AI_MODEL=claude-sonnet-4-5-20250929
```

### AI 機能を無効にする

AI 機能が不要な場合は、プロバイダを `none` に設定します。

```
AI_PROVIDER=none
```

この場合、`/ai/suggest` エンドポイントはエラーを返しますが、会計機能には影響しません。

---

## MinIO の設定

MinIO はファイル添付（証憑画像、PDFなど）の保存に使用される S3 互換オブジェクトストレージです。

### 開発環境

Docker Compose で自動的にセットアップされます。`minio-init` コンテナがデフォルトバケット `documents` を作成します。

```
MINIO_ENDPOINT=http://localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=documents
```

### MinIO コンソール

ブラウザで http://localhost:9001 にアクセスすると、MinIO のWeb管理画面を利用できます。

- ユーザー名: `minioadmin`
- パスワード: `minioadmin`

### 本番環境で AWS S3 を使用する場合

MinIO の代わりに AWS S3 を使用できます。エンドポイントを S3 リージョンの URL に変更し、IAM クレデンシャルを設定してください。

```
MINIO_ENDPOINT=https://s3.ap-northeast-1.amazonaws.com
MINIO_ACCESS_KEY=AKIAXXXXXXXXXXXXXXXX
MINIO_SECRET_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
MINIO_BUCKET=your-accounting-documents
```

---

## 本番デプロイ時の注意事項

### セキュリティ

1. **JWT 鍵**: 4096ビット以上の RSA 鍵を使用し、秘密鍵のファイル権限を `600` に制限する
2. **管理者パスワード**: `ADMIN_PASSWORD` を強力なパスワードに変更する。シード後は環境変数から削除してもよい
3. **CORS**: `CORS_ORIGIN` を実際のフロントエンドドメインに制限する
4. **レートリミット**: `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` を本番の負荷に合わせて調整する
5. **API キー**: MinIO の `minioadmin` / `minioadmin` を本番用のクレデンシャルに変更する

### データベース

1. **接続文字列**: `DATABASE_URL` にパスワードを含む場合、環境変数の管理に注意する（シークレットマネージャーの利用を推奨）
2. **バックアップ**: PostgreSQL の定期バックアップを設定する
3. **SSL接続**: 本番では `?sslmode=require` を接続文字列に付与する

### 環境変数の管理

本番環境では `.env` ファイルの代わりに、以下の方法を推奨します。

- Docker / Kubernetes のシークレット機能
- AWS Secrets Manager / GCP Secret Manager
- HashiCorp Vault

### NODE_ENV の設定

```
NODE_ENV=production
```

`production` モードではデバッグ情報の出力が抑制され、パフォーマンスが最適化されます。

---

## 次のステップ

- [クイックスタート](./01_quick-start.md) - 初回セットアップがまだの場合
- [最初の仕訳チュートリアル](./03_first-journal.md) - APIで仕訳を登録してみる
