# ts-ddd

TypeScript + DDD サンプルプロジェクト

## 技術スタック

- **Runtime**: Node.js
- **Framework**: Hono
- **Database**: SQLite (libsql)
- **ORM**: Drizzle ORM
- **Validation**: Zod
- **Error Handling**: neverthrow

## セットアップ

### 1. 依存関係のインストール

```bash
pnpm install
```

### 2. データベースのセットアップ

```bash
# マイグレーション実行
pnpm db:migrate

# シードデータ投入
pnpm db:seed
```

### 3. 開発サーバー起動

```bash
pnpm dev
```

http://localhost:3000 でサーバーが起動します。

## 利用可能なコマンド

| コマンド | 説明 |
|----------|------|
| `pnpm dev` | 開発サーバー起動（ホットリロード） |
| `pnpm build` | TypeScript ビルド |
| `pnpm start` | ビルド済みアプリ起動 |
| `pnpm test` | テスト実行（watch モード） |
| `pnpm test:run` | テスト実行（1回のみ） |
| `pnpm db:generate` | マイグレーションファイル生成 |
| `pnpm db:migrate` | マイグレーション実行 |
| `pnpm db:push` | スキーマを直接DBに反映 |
| `pnpm db:studio` | Drizzle Studio 起動（DB GUI） |
| `pnpm db:seed` | シードデータ投入 |

## DB GUI

```bash
pnpm db:studio
```

https://local.drizzle.studio でDBの中身を確認・編集できます。
