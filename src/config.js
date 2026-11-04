// Defaults and limits used across the panel.

export const DEFAULTS = { baseUrl: "", apiKey: "", model: "", ctxWindow: "", maxPage: "", temperature: "", profile: "" };
export const DEFAULT_MAX_PAGE = 30000;    // characters of the page sent when the user sets no max page size
export const ANSWER_ROOM_TOKENS = 1000;   // part of the context window kept free for the reply
export const CHARS_PER_TOKEN = 3.5;       // on the safe side: German text and numbers need more tokens than English

export const REQUEST_TIMEOUT_MS = 180000;
