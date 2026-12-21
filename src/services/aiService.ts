/**
 * AI service layer — the only module that knows about Gemini / OCR.
 * UI depends on these typed functions, not on any SDK (Dependency Inversion),
 * so swapping to a backend proxy (`POST /api/ai/parse`) is a one-file change.
 */
import type { ParsedExpense, ReceiptScan, ServiceResult } from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/categories';
import { toISODate } from '../utils/format';

/** Read from `.env` → `VITE_GEMINI_API_KEY=...`. Empty ⇒ local heuristic fallback. */
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY ?? '';
const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Keyword → category map used by the offline parser. */
const KEYWORDS: Record<string, { category: string; subcategory?: string }> = {
  food: { category: 'Food' }, lunch: { category: 'Food' }, dinner: { category: 'Food' }, breakfast: { category: 'Food' },
  pizza: { category: 'Food' }, coffee: { category: 'Food' }, swiggy: { category: 'Food' }, zomato: { category: 'Food' },
  fruit: { category: 'Housing', subcategory: 'Fruits' }, fruits: { category: 'Housing', subcategory: 'Fruits' },
  vegetable: { category: 'Housing', subcategory: 'Vegetables' }, vegetables: { category: 'Housing', subcategory: 'Vegetables' },
  grocery: { category: 'Housing', subcategory: 'Groceries' }, groceries: { category: 'Housing', subcategory: 'Groceries' },
  rent: { category: 'Housing' }, uber: { category: 'Transportation' }, ola: { category: 'Transportation' },
  taxi: { category: 'Transportation' }, bus: { category: 'Transportation' }, metro: { category: 'Transportation' },
  petrol: { category: 'Car' }, fuel: { category: 'Car' }, netflix: { category: 'Entertainment' }, movie: { category: 'Entertainment' },
  prime: { category: 'Entertainment' }, recharge: { category: 'Phone' }, mobile: { category: 'Phone' },
  book: { category: 'Education' }, course: { category: 'Education' }, medicine: { category: 'Health' }, doctor: { category: 'Health' },
  gym: { category: 'Sports' }, shirt: { category: 'Clothing' }, shoes: { category: 'Clothing' }, flight: { category: 'Travel' },
  hotel: { category: 'Travel' }, beer: { category: 'Alcohol' }, laptop: { category: 'Electronics' }, gift: { category: 'Gifts' },
  donation: { category: 'Donations' },
  transport: { category: 'Transportation' }, cab: { category: 'Transportation' }, auto: { category: 'Transportation' },
  train: { category: 'Transportation' }, rapido: { category: 'Transportation' }, tea: { category: 'Food' }, chai: { category: 'Food' },
  snacks: { category: 'Food' }, restaurant: { category: 'Food' }, burger: { category: 'Food' }, milk: { category: 'Housing', subcategory: 'Groceries' },
  apple: { category: 'Housing', subcategory: 'Fruits' }, banana: { category: 'Housing', subcategory: 'Fruits' },
  electricity: { category: 'Home' }, furniture: { category: 'Home' }, wifi: { category: 'Phone' }, internet: { category: 'Phone' },
  haircut: { category: 'Beauty' }, salon: { category: 'Beauty' }, cricket: { category: 'Sports' }, party: { category: 'Social' },
  clothes: { category: 'Clothing' }, jeans: { category: 'Clothing' }, phone: { category: 'Phone' }, cigarette: { category: 'Cigarette' },
  vet: { category: 'Pets' }, repair: { category: 'Repairs' }, mechanic: { category: 'Repairs' }, fees: { category: 'Education' },
  tuition: { category: 'Education' },
  shampoo: { category: 'Beauty' }, soap: { category: 'Beauty' }, cream: { category: 'Beauty' }, lotion: { category: 'Beauty' },
  perfume: { category: 'Beauty' }, toothpaste: { category: 'Health' }, tablet: { category: 'Health' }, syrup: { category: 'Health' },
  cookies: { category: 'Food' }, cookie: { category: 'Food' }, chocolate: { category: 'Food' }, biscuit: { category: 'Food' },
  chips: { category: 'Food' }, juice: { category: 'Food' }, coke: { category: 'Food' }, icecream: { category: 'Food' },
  rice: { category: 'Housing', subcategory: 'Groceries' }, atta: { category: 'Housing', subcategory: 'Groceries' },
  dal: { category: 'Housing', subcategory: 'Groceries' }, oil: { category: 'Housing', subcategory: 'Groceries' },
  sugar: { category: 'Housing', subcategory: 'Groceries' }, eggs: { category: 'Housing', subcategory: 'Groceries' },
  bread: { category: 'Housing', subcategory: 'Groceries' }, flour: { category: 'Housing', subcategory: 'Groceries' },
  onion: { category: 'Housing', subcategory: 'Vegetables' }, tomato: { category: 'Housing', subcategory: 'Vegetables' },
  potato: { category: 'Housing', subcategory: 'Vegetables' }, mango: { category: 'Housing', subcategory: 'Fruits' },
  detergent: { category: 'Home' }, bulb: { category: 'Home' }, batteries: { category: 'Electronics' }, charger: { category: 'Electronics' }, amazon: { category: 'Shopping' }, flipkart: { category: 'Shopping' }, investment: { category: 'Investments' }, salary: { category: 'Salary' }, bonus: { category: 'Bonus' },
  dividend: { category: 'Investments' }, freelance: { category: 'Part-Time Job' }, shopping: { category: 'Shopping' },
};

const ALL_NAMES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((c) => c.name);
const INCOME_NAMES = new Set(INCOME_CATEGORIES.map((c) => c.name));

/* ---------------------------------------------------------------------------
 * Local (offline) parser — handles one OR many expenses in a single sentence:
 *   "spent 50 on food, 200 for uber and 1200 on groceries"
 *   "food 50 transport 30 netflix 649"
 *   "received salary 65000 and paid rent 15000 by card"
 * ------------------------------------------------------------------------- */

type Tok = { kind: 'amount'; value: number } | { kind: 'cat'; category: string; subcategory?: string } | { kind: 'word' };

/** Clause separators: commas, semicolons, new lines, "and", "then", "also", "&", "+". */
const CLAUSE_SPLIT = /[,;\n]+|\s+(?:and|then|also|plus)\s+|\s*[&+]\s*/i;

/** "₹1,200", "rs.50", "50rs", "1.5k", "2 lakh" → number */
const AMOUNT_RE = /^(?:₹|rs\.?|inr)?(\d+(?:\.\d+)?)(k|l|lakh|lakhs|rs|₹|rupees?|\/-)?$/;

function lookupCategory(word: string): { category: string; subcategory?: string } | undefined {
  if (KEYWORDS[word]) return KEYWORDS[word];
  const singular = word.replace(/(es|s)$/, '');
  if (KEYWORDS[singular]) return KEYWORDS[singular];
  const direct = ALL_NAMES.find((n) => n.toLowerCase() === word || n.toLowerCase() === singular);
  return direct ? { category: direct } : undefined;
}

function tokenize(clause: string): Tok[] {
  // join "1,200" → "1200" and split "₹ 50" / "50 rs" style tokens
  const words = clause.toLowerCase().replace(/(\d),(\d)/g, '$1$2').replace(/(₹|rs\.?)\s+(\d)/g, '$1$2').split(/[^a-z0-9.₹/\-]+/).filter(Boolean);
  const toks: Tok[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const m = w.match(AMOUNT_RE);
    if (m) {
      let v = Number(m[1]);
      const unit = m[2] ?? (words[i + 1] && /^(k|lakh|lakhs)$/.test(words[i + 1]) ? words[++i] : undefined);
      if (unit === 'k') v *= 1_000;
      if (unit === 'l' || unit?.startsWith('lakh')) v *= 100_000;
      toks.push({ kind: 'amount', value: v });
      continue;
    }
    const hit = lookupCategory(w);
    toks.push(hit ? { kind: 'cat', ...hit } : { kind: 'word' });
  }
  return toks;
}

const isIncomeText = (t: string) => /\b(received|earned|got paid|credited|income|salary|bonus|dividend)\b/.test(t);
const methodOf = (t: string): ParsedExpense['method'] =>
  /\b(card|credit|debit|upi|online|gpay|paytm|phonepe)\b/.test(t) ? 'card' : /\bcash\b/.test(t) ? 'cash' : undefined;

/** Parse every (amount, category) pair in the text. Returns [] if no amount was found. */
export function parseExpensesLocally(input: string): ParsedExpense[] {
  // thousands separators (1,200 / 1,20,000) must not be treated as clause commas
  const text = input.replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  const d = new Date();
  if (/\byesterday\b/i.test(text)) d.setDate(d.getDate() - 1);
  const date = toISODate(d);
  const globalMethod = methodOf(text.toLowerCase());
  const out: ParsedExpense[] = [];

  for (const clause of text.split(CLAUSE_SPLIT).map((c) => c?.trim()).filter(Boolean) as string[]) {
    const toks = tokenize(clause);
    const amountIdx = toks.flatMap((t, i) => (t.kind === 'amount' ? [i] : []));
    if (amountIdx.length === 0) {
      // "food 50, transport" → a category with no amount continues nothing; skip
      continue;
    }
    // Decide pairing direction: "food 50 bus 30" (category first) vs "50 food 30 bus" (amount first)
    const firstCat = toks.findIndex((t) => t.kind === 'cat');
    const catFirst = firstCat !== -1 && firstCat < amountIdx[0];

    amountIdx.forEach((ai, n) => {
      // window of tokens belonging to this amount
      const lo = catFirst ? (n === 0 ? 0 : amountIdx[n - 1] + 1) : ai + 1;
      const hi = catFirst ? ai : (n + 1 < amountIdx.length ? amountIdx[n + 1] : toks.length);
      let cat = toks.slice(lo, hi).find((t) => t.kind === 'cat') as Extract<Tok, { kind: 'cat' }> | undefined;
      // fallback: any category in the clause when there is a single amount
      if (!cat && amountIdx.length === 1) cat = toks.find((t) => t.kind === 'cat') as typeof cat;
      const amount = (toks[ai] as Extract<Tok, { kind: 'amount' }>).value;
      const income = cat ? INCOME_NAMES.has(cat.category) : isIncomeText(clause.toLowerCase());
      out.push({
        type: income ? 'income' : 'expense',
        amount,
        category: cat?.category ?? (income ? 'Others' : undefined),
        subcategory: cat?.subcategory,
        title: cat?.subcategory ?? cat?.category ?? clause.slice(0, 40),
        method: methodOf(clause.toLowerCase()) ?? globalMethod,
        date,
        note: clause,
        confidence: cat ? 0.95 : 0.5,
        source: 'local-heuristic',
      });
    });
  }
  return out;
}

/** Back-compat single-item helper. */
export function parseExpenseLocally(text: string): ParsedExpense {
  return parseExpensesLocally(text)[0] ?? { note: text, confidence: 0, source: 'local-heuristic' };
}

/**
 * Parse a natural-language sentence into one or more structured expense/income entries.
 *
 * @example
 *   await parseExpensesWithGemini('spent 50 on food, 200 on uber and 1200 on groceries')
 *   // → { ok: true, data: [ {amount:50,category:'Food'}, {amount:200,category:'Transportation'},
 *   //                       {amount:1200,category:'Housing',subcategory:'Groceries'} ] }
 *
 * @param text - Free-form user input (typed or pasted).
 * @param signal - Optional AbortSignal so the UI can cancel stale requests while typing.
 * @returns `ServiceResult<ParsedExpense[]>`; never throws.
 *
 * Uses Google Gemini when `VITE_GEMINI_API_KEY` is set, otherwise the local parser.
 * ⚠️ In production, proxy this through your Node backend so the key isn't shipped to the browser.
 */
export async function parseExpensesWithGemini(text: string, signal?: AbortSignal): Promise<ServiceResult<ParsedExpense[]>> {
  if (!text.trim()) return { ok: false, error: 'Empty input' };

  if (!GEMINI_API_KEY) {
    await sleep(350); // simulate network latency for realistic UX
    return { ok: true, data: parseExpensesLocally(text) };
  }

  const prompt = `Extract EVERY financial transaction from the text below. Reply ONLY with a JSON array of objects:
{"type":"expense"|"income","amount":number,"title":string,"category":one of [${ALL_NAMES.join(', ')}],
"subcategory":"Fruits"|"Vegetables"|"Groceries"|null,"method":"cash"|"card"|null,"date":"yyyy-mm-dd"}
Today is ${toISODate(new Date())}. Text: """${text}"""`;

  try {
    const res = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      }),
      signal,
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const raw = JSON.parse(json.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]') as unknown;
    const list = (Array.isArray(raw) ? raw : [raw]) as (Partial<ParsedExpense> & { subcategory?: string | null; method?: 'cash' | 'card' | null })[];
    return {
      ok: true,
      data: list.map((p) => ({ ...p, subcategory: p.subcategory ?? undefined, method: p.method ?? undefined, note: text, confidence: 0.9, source: 'gemini' as const })),
    };
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { ok: false, error: 'aborted' };
    // Graceful degradation: never block the user because the AI is down.
    return { ok: true, data: parseExpensesLocally(text) };
  }
}

/** Single-result wrapper kept for callers that only need one entry. */
export async function parseExpenseWithGemini(text: string, signal?: AbortSignal): Promise<ServiceResult<ParsedExpense>> {
  const r = await parseExpensesWithGemini(text, signal);
  return r.ok && r.data?.length ? { ok: true, data: r.data[0] } : { ok: false, error: r.error ?? 'No amount found' };
}

/* ---------------------------------------------------------------------------
 * Bill / receipt OCR
 * ------------------------------------------------------------------------- */

/** Lines on a bill that are never purchasable items. */
const NON_ITEM = /\b(sub\s*-?total|total|tax|gst|cgst|sgst|igst|vat|cess|discount|savings|change|tender|tendered|balance|round(?:ing)?|invoice|bill\s*no|receipt|date|time|phone|tel|mobile|gstin|fssai|qty|rate|amount|thank|visit|cashier|table|token|order\s*no|paid|payment|upi|visa|mastercard|card\s*no)\b/i;
const PRICE_AT_END = /(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(?:\/-)?$/i;

const num = (s: string) => Number(s.replace(/,/g, ''));

/** Find a date like 08/12/2026, 8-12-26 or 2026-12-08 and return yyyy-mm-dd. */
function findDate(text: string): string | undefined {
  const iso = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const dmy = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (!dmy) return undefined;
  const y = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
  const [d, m] = [Number(dmy[1]), Number(dmy[2])];
  if (m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Guess what kind of bill this is from all of its words (restaurant → Food, pharmacy → Health …). */
function guessBillCategory(text: string): { category: string; subcategory?: string } | undefined {
  const t = text.toLowerCase();
  if (/restaurant|cafe|café|dhaba|kitchen|bistro|food|biryani|pizza|swiggy|zomato/.test(t)) return { category: 'Food' };
  if (/pharma|medical|chemist|clinic|hospital|apollo/.test(t)) return { category: 'Health' };
  if (/mart|supermarket|kirana|grocery|bigbasket|dmart|blinkit|zepto|reliance fresh/.test(t)) return { category: 'Housing', subcategory: 'Groceries' };
  if (/petrol|fuel|hp |indian oil|bharat petroleum|shell/.test(t)) return { category: 'Car' };
  if (/salon|spa|parlour|parlor/.test(t)) return { category: 'Beauty' };
  if (/fashion|apparel|clothing|textile|garment/.test(t)) return { category: 'Clothing' };
  if (/electronics|digital|croma/.test(t)) return { category: 'Electronics' };
  for (const w of t.split(/[^a-z]+/)) { const hit = lookupCategory(w); if (hit && !INCOME_NAMES.has(hit.category)) return hit; }
  return undefined;
}

/**
 * Turn raw OCR text from a bill into structured data: merchant, total, date and categorised line items.
 * Pure function — unit-testable and reused when the user edits the recognised text.
 */
export function parseReceiptText(text: string): Omit<ReceiptScan, 'confidence' | 'engine'> {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s{2,}/g, ' ').trim()).filter(Boolean);
  const merchant = lines.find((l) => /[a-z]{3,}/i.test(l) && !NON_ITEM.test(l))?.replace(/[^\w &'.-]/g, '').trim();
  const date = findDate(text) ?? toISODate(new Date());
  const method = methodOf(text.toLowerCase()) ;
  const bill = guessBillCategory(text);

  // Total: prefer "grand total" / "net amount" / "amount payable", then the last plain "total" that isn't a subtotal.
  let total: number | undefined;
  const totalLines = lines.filter((l) => /\b(grand\s*total|net\s*(amount|payable)|amount\s*payable|to\s*pay|total)\b/i.test(l) && !/sub\s*-?total/i.test(l));
  const best = totalLines.find((l) => /grand|net|payable|to\s*pay/i.test(l)) ?? totalLines[totalLines.length - 1];
  const tm = best?.match(PRICE_AT_END);
  if (tm) total = num(tm[1]);

  const items: ParsedExpense[] = [];
  for (const line of lines) {
    if (NON_ITEM.test(line) || line === merchant) continue;
    const m = line.match(PRICE_AT_END);
    if (!m || m.index === undefined) continue;
    const amount = num(m[1]);
    // strip trailing qty × rate columns, keep the description
    const name = line.slice(0, m.index).replace(/(\s+[\d.,x×@]+)+\s*$/i, '').replace(/^[\d.)\-\s]+/, '').trim();
    if (!/[a-z]{2,}/i.test(name) || !amount || amount > 10_000_000) continue;
    let hit: { category: string; subcategory?: string } | undefined;
    for (const w of name.toLowerCase().split(/[^a-z]+/)) { hit = lookupCategory(w); if (hit) break; }
    const cat = hit && !INCOME_NAMES.has(hit.category) ? hit : bill;
    items.push({
      type: 'expense', amount, title: name.slice(0, 40), category: cat?.category, subcategory: cat?.subcategory,
      method, date, note: merchant ? `${merchant}: ${name}` : name, confidence: hit ? 0.85 : bill ? 0.6 : 0.3, source: 'ocr',
    });
  }
  return { text, merchant, total, date, method, category: bill?.category, items };
}

/** Same-origin paths so OCR works offline and inside sandboxed hosts (no CDN calls). */
const OCR_BASE = new URL('./tesseract/', document.baseURI).href;
const OCR_ASSETS = { workerPath: `${OCR_BASE}worker.min.js`, corePath: OCR_BASE, langPath: OCR_BASE };

/**
 * Tesseract looks in IndexedDB (`./eng.traineddata`) before downloading language data.
 * We ship the model as base64 text (some static hosts refuse binary .gz files) and seed that
 * cache once, so every later scan starts instantly and works offline.
 */
async function ensureLanguageData(onProgress?: (stage: string, pct: number) => void) {
  const { get, set } = await import('idb-keyval');
  const KEY = './eng.traineddata';
  try { if (await get(KEY)) return; } catch { return; /* no IndexedDB → let Tesseract fetch normally */ }
  onProgress?.('Downloading English language model…', 8);
  const b64 = await (await fetch(`${OCR_BASE}eng.traineddata.gz.b64.txt`)).text();
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  await set(KEY, bytes); // gzip is detected and inflated by Tesseract itself
}

const fileToBase64 = (file: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });

/**
 * Scan a bill / receipt image and extract its line items.
 *
 * - With `VITE_GEMINI_API_KEY`: sends the image to Gemini Vision and asks for structured JSON.
 * - Otherwise: runs Tesseract.js OCR fully in the browser (WebAssembly, lazy-loaded) and
 *   parses the text with {@link parseReceiptText}.
 *
 * @param file - Photo or screenshot of the bill (jpg/png/webp).
 * @param onProgress - Called with a human-readable stage and 0..100 progress for the loading UI.
 * @returns `ServiceResult<ReceiptScan>`; never throws.
 */
export async function scanReceiptWithOCR(
  file: Blob,
  onProgress?: (stage: string, pct: number) => void,
): Promise<ServiceResult<ReceiptScan>> {
  try {
    if (GEMINI_API_KEY) {
      onProgress?.('Sending bill to Gemini Vision…', 30);
      const res = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [
            { inlineData: { mimeType: file.type || 'image/png', data: await fileToBase64(file) } },
            { text: 'Transcribe this bill exactly, one printed line per line, keeping prices at the end of each line. Output plain text only.' },
          ] }],
          generationConfig: { temperature: 0 },
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      onProgress?.('Categorising items…', 100);
      return { ok: true, data: { ...parseReceiptText(text), confidence: 90, engine: 'gemini-vision' } };
    }

    onProgress?.('Loading OCR engine…', 5);
    await ensureLanguageData(onProgress);
    const { createWorker } = await import('tesseract.js'); // code-split: only downloaded when scanning
    const worker = await createWorker('eng', 1, {
      ...OCR_ASSETS,
      logger: (m: { status: string; progress: number }) => {
        const label = m.status === 'recognizing text' ? 'Reading the bill…' : m.status.replace(/^\w/, (c) => c.toUpperCase()) + '…';
        const pct = m.status === 'recognizing text' ? 40 + m.progress * 55 : 5 + m.progress * 35;
        onProgress?.(label, Math.round(pct));
      },
    });
    const { data } = await worker.recognize(file);
    await worker.terminate();
    onProgress?.('Categorising items…', 100);
    return { ok: true, data: { ...parseReceiptText(data.text), confidence: Math.round(data.confidence), engine: 'tesseract' } };
  } catch (e) {
    return { ok: false, error: `Could not read the bill (${(e as Error).message}). Try a sharper, well-lit photo.` };
  }
}
