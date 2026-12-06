// Defaults and limits used across the panel.

// paidTerms: the version of the paid-mode usage terms the user accepted ("" = not accepted)
export const DEFAULTS = { paid: false, paidTerms: "", baseUrl: "", apiKey: "", model: "", ctxWindow: "", maxPage: "", temperature: "", profile: "" };

export const PAID_CTX_WINDOW = 128000;   // paid mode: the window the server plans with (PAID_CTX_WINDOW in server/paid.py)
// the version of the usage terms shown under Paid mode (TERMS_VERSION in server/paid.py); a new one asks again
export const TERMS_VERSION = "2026-12-03";

export const SERVER_URL = "http://127.0.0.1:8765";   // the Python server with the AI logic (start-server.bat)
