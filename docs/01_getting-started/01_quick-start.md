# クイックスタートガイド

5分でローカル環境にAI会計システムを立ち上げる手順です。

---

## 前提条件

以下のソフトウェアがインストールされている必要があります。

| ソフトウェア | バージョン | 確認コマンド |
|-------------|-----------|-------------|
| Node.js | 20 以上 | `node -v` |
| npm | 10 以上 | `npm -v` |
| Docker / Docker Compose | 最新推奨 | `docker compose version` |
| Git | 任意 | `git --version` |
| OpenSSL | 任意 | `openssl version` |

---

## 1. リポジトリをクローン

```bash
git clone https://github.com/your-org/CreateAccountingApps.git
cd CreateAccountingApps
```

---

## 2. Docker コンテナを起動

PostgreSQL（ポート 5433）と MinIO（ポート 9000/9001）を起動します。

```bash
docker compose up -d
```

起動状態を確認します。

```bash
docker compose ps
```

以下の3つのコンテナが `running` または `healthy` であればOKです。

| コンテナ名 | 役割 | ポート |
|-----------|------|-------|
| `accounting-db` | PostgreSQL 16 | 5433 |
| `accounting-minio` | MinIO (S3互換ストレージ) | 9000 (API) / 9001 (Console) |
| `minio-init` | バケット初期化 (起動後自動終了) | ― |

> **注意**: ポート 5433 を使用しています（デフォルトの 5432 ではありません）。ローカルに別の PostgreSQL がある場合でも競合しません。

---

## 3. 環境変数を設定

`.env.example` をコピーして `.env` を作成します。

```bash
cp .env.example .env
```

---

## 4. JWT 鍵ペアを生成

認証に RS256 アルゴリズムを使用するため、公開鍵/秘密鍵のペアが必要です。

```bash
mkdir -p keys
openssl genrsa -out keys/private.pem 2048
openssl rsa -in keys/private.pem -pubout -out keys/public.pem
```

`.env` 内の鍵パス設定がデフォルトのままであれば、追加の変更は不要です。

```
JWT_PRIVATE_KEY_PATH=./keys/private.pem
JWT_PUBLIC_KEY_PATH=./keys/public.pem
```

---

## 5. 依存関係をインストール

プロジェクトルートで実行します。npm workspaces により `packages/core` と `packages/web` の両方がインストールされます。

```bash
npm install
```

---

## 6. データベースを初期化

### スキーマを適用

```bash
npm run db:push -w packages/core
```

### シードデータを投入

勘定科目（日本標準）、通貨、税区分、管理者ユーザーが作成されます。

```bash
npm run db:seed -w packages/core
```

> **デフォルトの管理者アカウント**:
> - メール: `admin@example.com`
> - パスワード: `changeme`
>
> `.env` の `ADMIN_EMAIL` / `ADMIN_PASSWORD` で変更できます。

---

## 7. 開発サーバーを起動

2つのターミナルを開いて、それぞれ起動します。

**ターミナル1 — API サーバー (ポート 3000)**

```bash
npm run dev:core
```

**ターミナル2 — Web UI (ポート 5173)**

```bash
npm run dev:web
```

---

## 8. 動作確認

### ヘルスチェック

```bash
curl http://localhost:3000/health
```

以下のようなレスポンスが返れば成功です。

```json
{
  "ok": true,
  "data": {
    "status": "ok",
    "timestamp": "2025-04-01T00:00:00.000Z"
  }
}
```

### ログイン

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@example.com", "password": "changeme"}'
```

JWT トークンが返されれば、セットアップ完了です。

### Web UI

ブラウザで http://localhost:5173 を開きます。

---

## トラブルシューティング

| 症状 | 原因と対処 |
|------|-----------|
| `docker compose up` でポートが競合する | 別のサービスが 5433, 9000, 9001 を使用中。`docker compose down` してから再起動 |
| `db:push` で接続エラー | Docker コンテナが起動完了していない。`docker compose ps` で `healthy` を確認 |
| JWT 関連のエラー | `keys/` ディレクトリに `private.pem` / `public.pem` が存在するか確認 |
| `npm install` で権限エラー | `sudo` は使わず、Node.js を nvm や Homebrew で管理する |

---

## 次のステップ

- [環境設定ガイド](./02_configuration.md) - 環境変数の詳細設定
- [最初の仕訳チュートリアル](./03_first-journal.md) - APIで仕訳を登録してみる
