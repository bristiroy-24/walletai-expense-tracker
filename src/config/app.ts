/** App-wide configuration. Currency here is the single source of truth for the UI. */
export const APP_CURRENCY = 'INR';
export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

/**
 * Base URL of the WalletAI REST API, e.g. `http://localhost:8000`.
 * When unset (static hosting / demo), goals are stored in the browser instead — same interface, same rules.
 */
export const API_BASE_URL: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
