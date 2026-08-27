import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const dataDir = path.join(process.cwd(), "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, "app.db");

declare global {
  // eslint-disable-next-line no-var
  var __inquiryDb: Database.Database | undefined;
}

function createDb(): Database.Database {
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS faqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reply_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_text TEXT NOT NULL,
      tone TEXT NOT NULL,
      generated_reply TEXT NOT NULL,
      used_faq_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const faqCount = db.prepare("SELECT COUNT(*) as count FROM faqs").get() as {
    count: number;
  };

  if (faqCount.count === 0) {
    const insert = db.prepare(
      "INSERT INTO faqs (question, answer, tags) VALUES (?, ?, ?)"
    );
    const seed: [string, string, string][] = [
      [
        "注文をキャンセルしたい",
        "マイページの「注文履歴」から対象の注文を選択し、「キャンセル」ボタンを押してください。発送済みの場合はキャンセルできないため、サポートまでご連絡ください。",
        "注文,キャンセル,返品",
      ],
      [
        "商品が届かない",
        "配送状況はマイページの「注文履歴」からご確認いただけます。通常、発送から3〜5営業日以内にお届けします。それを過ぎても届かない場合はお手数ですが配送業者の伝票番号を添えてご連絡ください。",
        "配送,届かない,遅延",
      ],
      [
        "パスワードを忘れた",
        "ログイン画面の「パスワードをお忘れの方」からご登録のメールアドレスを入力すると、再設定用のリンクをお送りします。メールが届かない場合は迷惑メールフォルダもご確認ください。",
        "アカウント,パスワード,ログイン",
      ],
      [
        "返金はいつ反映されますか",
        "返金処理完了後、クレジットカード請求への反映まで通常5〜10営業日ほどお時間をいただいております。銀行口座への返金の場合は3〜5営業日ほどで反映されます。",
        "返金,支払い,請求",
      ],
      [
        "領収書を発行してほしい",
        "マイページの「注文履歴」から対象の注文を選択し、「領収書を発行」ボタンよりPDF形式でダウンロードいただけます。宛名の指定が必要な場合はサポートまでご連絡ください。",
        "領収書,請求書,経理",
      ],
    ];
    const insertMany = db.transaction((rows: [string, string, string][]) => {
      for (const row of rows) insert.run(...row);
    });
    insertMany(seed);
  }

  return db;
}

export function getDb(): Database.Database {
  if (!global.__inquiryDb) {
    global.__inquiryDb = createDb();
  }
  return global.__inquiryDb;
}

export interface Faq {
  id: number;
  question: string;
  answer: string;
  tags: string;
  created_at: string;
}

export interface ReplyHistoryRow {
  id: number;
  inquiry_text: string;
  tone: string;
  generated_reply: string;
  used_faq_ids: string;
  created_at: string;
}
