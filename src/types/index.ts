/** Domain models — shared by store, services and UI. Mirror these in your backend DTOs. */

export type TransactionType = 'expense' | 'income';
export type PaymentMethod = 'cash' | 'card';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  category: string;
  /** Optional nested item, e.g. Housing → Groceries */
  subcategory?: string;
  method: PaymentMethod;
  /** ISO date string (yyyy-mm-dd) */
  date: string;
  note?: string;
  createdAt: number;
}

export type NewTransaction = Omit<Transaction, 'id' | 'createdAt'>;

export interface Budget {
  id: string;
  name: string;
  category: string;
  limit: number;
}

export interface CategoryDef {
  name: string;
  emoji: string;
  color: string;
  children?: string[];
}

export type View = 'home' | 'charts' | 'budget' | 'goals';

/** Structured output of the AI parsers (Gemini / OCR). All fields optional — partial autofill. */
export interface ParsedExpense {
  type?: TransactionType;
  amount?: number;
  title?: string;
  category?: string;
  subcategory?: string;
  method?: PaymentMethod;
  date?: string;
  note?: string;
  /** 0..1 — how confident the parser is */
  confidence: number;
  source: 'gemini' | 'local-heuristic' | 'ocr';
}

export interface ServiceResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

/** Result of scanning a bill/receipt image. */
export interface ReceiptScan {
  /** Raw recognised text (editable by the user, re-parsed on change) */
  text: string;
  merchant?: string;
  /** Grand total printed on the bill, if found */
  total?: number;
  date?: string;
  method?: PaymentMethod;
  /** Bill-level category guess, e.g. a restaurant bill → Food */
  category?: string;
  /** Individual line items, each categorised */
  items: ParsedExpense[];
  /** 0..100 mean OCR confidence */
  confidence: number;
  engine: 'tesseract' | 'gemini-vision';
}
