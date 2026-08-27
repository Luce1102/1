import { getDb, type Faq } from "./db";

/**
 * 日本語は分かち書きされていないため、形態素解析なしでも動く
 * 文字バイグラム(2文字ずつのスライス)の重なり具合でスコアリングする簡易類似度計算。
 */
function toBigrams(text: string): Set<string> {
  const normalized = text.toLowerCase().replace(/\s+/g, "");
  const bigrams = new Set<string>();
  for (let i = 0; i < normalized.length - 1; i++) {
    bigrams.add(normalized.slice(i, i + 2));
  }
  if (bigrams.size === 0 && normalized.length > 0) {
    bigrams.add(normalized);
  }
  return bigrams;
}

function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const gram of a) {
    if (b.has(gram)) intersection++;
  }
  return intersection / Math.min(a.size, b.size);
}

export interface ScoredFaq extends Faq {
  score: number;
}

export function findRelevantFaqs(
  inquiryText: string,
  topK = 3,
  minScore = 0.08
): ScoredFaq[] {
  const db = getDb();
  const faqs = db.prepare("SELECT * FROM faqs ORDER BY id ASC").all() as Faq[];
  const inquiryGrams = toBigrams(inquiryText);

  const scored: ScoredFaq[] = faqs.map((faq) => {
    const faqGrams = toBigrams(`${faq.question} ${faq.tags}`);
    return { ...faq, score: similarity(inquiryGrams, faqGrams) };
  });

  return scored
    .filter((f) => f.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
