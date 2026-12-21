# WalletAI — Smart Expense Tracker

React 19 · TypeScript (strict) · Vite · Tailwind v4 · Zustand (persist → localStorage) · Recharts · Lucide

```bash
npm install
npm run dev
```

Optional: `cp .env.example .env` and set `VITE_GEMINI_API_KEY` to use real Gemini parsing (otherwise an offline heuristic parser is used).

## Architecture
```
src/
  types/        Domain models (Transaction, Budget, Goal, ParsedExpense, ServiceResult)
  constants/    Expense & income category definitions (incl. nested Housing items)
  store/        useWalletStore — Zustand + persist, thin actions (swap for API repository later)
  services/     aiService — parseExpenseWithGemini, scanReceiptWithOCR (typed, never throw)
  hooks/        useBalances, useFilteredTransactions, useMonthlyStats, useMagicInput (debounce + AbortController)
  components/   Header, CalendarPicker, EntryForm, ChartsPanel, AIInsightCard, BottomNav, ProfileMenu, Budget/Goals/Categories views
```
Design notes: UI depends on service interfaces, not SDKs (DIP); derived data is computed in memoised hooks, not stored;
AI failures degrade gracefully to the local parser; the Gemini key should be proxied via a backend in production.

## Savings Goals module (backend + PostgreSQL)

Layers: `backend/app/routes` → `services` → `repositories` → `models` (SQLAlchemy 2, Alembic, FastAPI).

```bash
service postgresql start
cd backend && pip install -r requirements.txt && cp .env.example .env
alembic upgrade head        # additive migration 0001
python -m pytest -q         # 9 API tests against walletai_test
uvicorn app.main:app --port 8000
# in another shell, from the project root:
VITE_API_URL=http://localhost:8000 npm run dev
```

Without `VITE_API_URL` the frontend falls back to `LocalGoalsRepository` (browser storage, same rules).

### Gemini Insights & contributions
- `src/services/insightsService.ts` computes spend variance, a category reduction plan and a savings-goal plan from the same data as the charts; Gemini (if `VITE_GEMINI_API_KEY` is set) only rewrites the advice wording.
- `POST /api/goals/{id}/contributions {"amount": "500.00"}` adds money atomically (row lock, `SELECT … FOR UPDATE`), auto-marks REACHED, and rejects amounts above what is left (422) or on paused/reached goals (409).

## Authentication

**Backend** (`/api/v1/auth`, async SQLAlchemy + psycopg 3, bcrypt, PyJWT)

| Method | Path | |
|---|---|---|
| POST | `/register` | `{full_name, email, password}` → 201 `{user, access_token, expires_in, refresh_token}` + refresh cookie; 409 if the email exists |
| POST | `/login` | `{email, password, remember_me}` → same shape; 401 `INVALID_CREDENTIALS` "Invalid email or password" for any failure |
| POST | `/refresh` | refresh token from the HTTP-only cookie (or body) → new access token; the refresh token is rotated, and replaying an old one revokes all the user's sessions |
| POST | `/logout` | revokes the refresh token, clears the cookie (204) |
| GET | `/me` | current user (Bearer access token) |
| POST | `/demo` | signs into `demo@walletai.app`, seeding sample goals on first use |
| POST | `/forgot-password` | always 202 with the same message (sending email needs a mail provider — not configured) |

- Access token: JWT (HS256), 15 min, kept **in memory** on the frontend. Refresh token: opaque, 30 days with "Remember me" (persistent cookie) or 24 h otherwise (session cookie); only its SHA-256 hash is stored (`refresh_tokens` table).
- Migration `0002_user_accounts` renames `display_name`→`full_name`, adds `email` (unique, lower-case CHECK), `hashed_password`, `currency`, `is_active`, and creates `refresh_tokens`. Existing rows are kept.
- Env: `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `COOKIE_SECURE` (see `backend/.env.example`).

**Frontend**
- Routes (hash router): `/signin`, `/signup` (public only) and `/dashboard`, `/analytics`, `/budgets`, `/goals` (protected).
- `src/store/useAuthStore.ts` (Zustand; persists only the profile), `src/services/apiClient.ts` (Bearer header, refresh-and-retry on 401, sign-out when refresh fails), `src/services/auth/*` (HTTP and browser-only repositories), `src/components/auth/*`.
- Expenses and budgets are still stored in the browser, one store per signed-in user (`walletai-store:<userId>`); goals are in PostgreSQL per user.
- "Continue with Google" is a hook (`src/services/oauth.ts`): it needs `VITE_GOOGLE_CLIENT_ID` plus a backend OAuth route, which is not built yet.
