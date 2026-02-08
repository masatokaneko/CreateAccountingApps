# 最初の仕訳チュートリアル

API を使って仕訳を登録し、確認・試算表チェックまでの一連の流れを体験します。

---

## 前提条件

- [クイックスタート](./01_quick-start.md) の手順が完了していること
- API サーバーがポート 3000 で起動していること（`npm run dev:core`）
- シードデータが投入済みであること（`npm run db:seed -w packages/core`）

---

## 1. 符号方式（Signed Amount Model）を理解する

本システムでは、仕訳明細に `debit`（借方）/ `credit`（貸方）の2列を持たず、**符号付き `amount` 1列** で表現します。

| 符号 | 意味 | 例 |
|------|------|----|
| **正（+）** | 借方（Debit） | 資産の増加、費用の発生 |
| **負（-）** | 貸方（Credit） | 負債の増加、収益の発生 |

1つの仕訳内の `amount` 合計は **必ず 0** になる必要があります（`SUM(amount) = 0`）。

**例**: 事務用品を現金 5,000円で購入

| 勘定科目 | 従来の記帳 | 本システムの `amount` |
|----------|-----------|---------------------|
| 事務用品費（費用） | 借方 5,000 | `"5000"` |
| 現金（資産） | 貸方 5,000 | `"-5000"` |
| **合計** | | **0** |

---

## 2. 認証トークンを取得する

API リクエストに JWT トークンが必要です。ログインしてトークンを取得します。

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"changeme"}' \
  | jq -r '.data.access_token')
echo $TOKEN
```

---

## 3. 勘定科目を確認する

シードデータで投入済みの勘定科目一覧を取得します。

```bash
curl -s http://localhost:3000/accounts \
  -H "Authorization: Bearer $TOKEN" | jq '.data[] | {account_code, account_name, account_type}'
```

主要な勘定科目（抜粋）:

| コード | 科目名 | 区分 |
|--------|--------|------|
| `1110` | 現金 | asset |
| `1120` | 普通預金 | asset |
| `1200` | 売掛金 | asset |
| `3100` | 買掛金 | liability |
| `6000` | 売上高 | revenue |
| `7010` | 仕入高 | expense |
| `7200` | 事務用品費 | expense |

---

## 4. 仕訳を作成する

### 例1: 現金売上 100,000円

現金が増え（借方 +）、売上が発生（貸方 -）します。

```bash
curl -s -X POST http://localhost:3000/journals \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "journal_date": "2025-04-01",
    "description": "4月分 現金売上",
    "lines": [
      { "account_code": "1110", "amount": "100000", "description": "現金" },
      { "account_code": "6000", "amount": "-100000", "description": "売上高" }
    ]
  }' | jq .
```

レスポンス（抜粋）:

```json
{
  "ok": true,
  "data": {
    "journalId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    "status": "draft"
  }
}
```

> 作成直後のステータスは常に `draft`（下書き）です。

仕訳IDを控えておきます:

```bash
JOURNAL_ID="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

### 例2: 消費税ありの3行仕訳

仕入 10,000円（税抜）+ 消費税 1,000円を買掛金で計上（合計: `10000 + 1000 + (-11000) = 0`）:

```bash
curl -s -X POST http://localhost:3000/journals \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "journal_date": "2025-04-10",
    "description": "商品仕入（税込）",
    "lines": [
      { "account_code": "7010", "amount": "10000", "tax_code": "tax_10_purch" },
      { "account_code": "1510", "amount": "1000" },
      { "account_code": "3100", "amount": "-11000" }
    ]
  }' | jq .
```

---

## 5. 仕訳を確認（Confirm）する

下書き仕訳を確定します。確定後は編集・削除ができなくなります。

```bash
curl -s -X POST http://localhost:3000/journals/$JOURNAL_ID/confirm \
  -H "Authorization: Bearer $TOKEN" | jq .
```

### 仕訳のライフサイクル

```
draft (下書き)  ── confirm ──→  confirmed (確定)  ── reverse ──→  reversed (取消)
      │
      └── delete ──→ deleted (論理削除 ※draftのみ)
```

| ステータス | 編集 | 削除 | 確定 | 取消 |
|-----------|:----:|:----:|:----:|:----:|
| draft | 可 | 可 | 可 | - |
| confirmed | - | - | - | 可 |
| reversed | - | - | - | - |

---

## 6. 試算表をチェックする

確定済みの仕訳が正しく反映されているか確認します。

```bash
curl -s "http://localhost:3000/reports/trial-balance?fiscal_period=2025-04" \
  -H "Authorization: Bearer $TOKEN" | jq .
```

> 試算表には **確定済み (confirmed)** の仕訳のみが反映されます。

その他のレポートも利用できます:

```bash
# 損益計算書
curl -s "http://localhost:3000/reports/profit-loss?fiscal_period=2025-04" \
  -H "Authorization: Bearer $TOKEN" | jq .

# 貸借対照表
curl -s "http://localhost:3000/reports/balance-sheet?date=2025-04-30" \
  -H "Authorization: Bearer $TOKEN" | jq .

# 総勘定元帳
curl -s "http://localhost:3000/reports/general-ledger?account_code=1110&date_from=2025-04-01&date_to=2025-04-30" \
  -H "Authorization: Bearer $TOKEN" | jq .
```

---

## 7. 仕訳を取り消す（Reverse）

確定済み仕訳を取り消すと、反対仕訳が自動生成されます。

```bash
curl -s -X POST http://localhost:3000/journals/$JOURNAL_ID/reverse \
  -H "Authorization: Bearer $TOKEN" | jq .
```

---

## バリデーションエラーの例

| エラー条件 | エラーメッセージ |
|-----------|---------------|
| 明細の合計が 0 でない | `Sum of line amounts must equal 0` |
| amount が 0 | `amount must not be 0` |
| 明細行が 1 行のみ | 最低 2 行必要（`lines` の `min(2)` バリデーション） |
| 不正な日付形式 | `Invalid date format (YYYY-MM-DD)` |

---

## 次のステップ

- **Web UI**: http://localhost:5173 で仕訳の作成・一覧・確認をGUIで操作
- **AI 仕訳提案**: `POST /ai/suggest` で AI が仕訳を提案（[環境設定](./02_configuration.md) で `AI_PROVIDER` の設定が必要）
- **API キー認証**: `POST /api-keys` で `ak_` プレフィックスの API キーを発行し、プログラムからアクセス
- **RBAC**: `admin` / `editor` / `viewer` / `ai_agent` の4ロールでアクセス制御
- **API リファレンス**: [README](../../README.md#api-overview) で全エンドポイント一覧を確認
