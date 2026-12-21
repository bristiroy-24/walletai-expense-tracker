/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_GEMINI_API_KEY?: string;
  /** WalletAI backend, e.g. http://localhost:8000 */
  readonly VITE_API_URL?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
