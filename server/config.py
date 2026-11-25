"""Defaults and limits used across the server."""

DEFAULT_MAX_PAGE = 30000    # characters of the page sent when the user sets no max page size
ANSWER_ROOM_TOKENS = 1000   # part of the context window kept free for the reply
CHARS_PER_TOKEN = 3.5       # on the safe side: German text and numbers need more tokens than English

REQUEST_TIMEOUT_S = 180

HOST = "127.0.0.1"          # only this computer can reach the server
PORT = 8765
