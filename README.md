# AI問い合わせ返信アシスタント

お客様からの問い合わせ内容を入力すると、AI (OpenAI API) が返信メールの文案を自動生成する
Webアプリケーションです。

## 主な機能

- **返信文案生成**: 問い合わせ本文とトーン(丁寧・フォーマル・カジュアル・簡潔)を指定して、
  AIが返信メールの文案を作成します。
- **FAQ参照**: 登録したFAQと問い合わせ内容の類似度を計算し、関連するFAQを自動で参照して
  回答精度を高めます(簡易的な文字バイグラム類似度によるマッチングで、外部の検索エンジンや
  ベクトルDBは不要です)。
- **履歴保存・一覧表示**: 生成した問い合わせと返信文案はSQLiteに保存され、後から一覧・詳細確認・削除ができます。

## 技術スタック

- [Next.js 14](https://nextjs.org/) (App Router) / TypeScript
- Tailwind CSS
- OpenAI API (`gpt-4o-mini` をデフォルト使用)
- SQLite ([better-sqlite3](https://github.com/WiseLibs/better-sqlite3)) — ファイルベースで追加のDBサーバー不要

## セットアップ

1. 依存パッケージをインストール

   ```bash
   npm install
   ```

2. 環境変数を設定

   ```bash
   cp .env.example .env.local
   ```

   `.env.local` を開き、`OPENAI_API_KEY` に自分のOpenAI APIキーを設定してください。
   `OPENAI_MODEL` は省略時 `gpt-4o-mini` が使われます。

3. 開発サーバーを起動

   ```bash
   npm run dev
   ```

   ブラウザで [http://localhost:3000](http://localhost:3000) を開きます。

初回起動時、`data/app.db` が自動作成され、サンプルFAQが5件投入されます。

## 画面構成

- `/` — 返信作成: 問い合わせ内容とトーンを入力して返信文案を生成
- `/history` — 履歴: これまでに生成した問い合わせ・返信の一覧と詳細表示、削除
- `/faqs` — FAQ管理: FAQの追加・一覧・削除

## ディレクトリ構成

```
app/
  page.tsx                返信作成ページ
  history/page.tsx        履歴ページ
  faqs/page.tsx           FAQ管理ページ
  api/
    generate-reply/route.ts  返信生成API
    history/route.ts         履歴一覧API
    history/[id]/route.ts    履歴削除API
    faqs/route.ts             FAQ一覧・追加API
    faqs/[id]/route.ts        FAQ削除API
lib/
  db.ts    SQLite初期化・スキーマ・シードデータ
  faq.ts   FAQ類似度検索ロジック
  openai.ts OpenAI呼び出し・プロンプト構築
components/
  NavBar.tsx ナビゲーション
data/
  app.db   SQLiteデータファイル(自動生成、Git管理外)
```

## 注意事項

- 本アプリはローカル/検証用途を想定した簡易実装です。本番運用する場合は、認証・アクセス制御、
  レート制限、監査ログなどの追加を検討してください。
- OpenAI APIの利用には料金が発生します。
- `npm audit` は Next.js に関する既知の脆弱性(Server Actions・Middleware・Image Optimization APIなど)を
  報告しますが、いずれも修正には Next.js 16 系へのメジャーアップグレードが必要です。本アプリはこれらの
  機能を使用していないため影響はありませんが、本番投入前には最新のNext.jsへの移行を検討してください。
