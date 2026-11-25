"""Small helpers that make Python behave like the JavaScript this code was ported from.

The prompts and decisions must stay the same as in the JavaScript version, but the two languages differ in details:
- In JavaScript, \\w, \\d and \\b only know ASCII letters and digits; in Python they also know "ä" or "é".
- JavaScript's \\s knows more space characters than Python's ASCII ones (e.g. the no-break space on web pages).
- "." and "^ $" treat line ends a little differently.
- JavaScript counts text length in UTF-16 units: an emoji counts as 2.
js_re() rewrites a JavaScript pattern into one that matches exactly the same text with Python's `regex` module
(which, unlike `re`, knows \\p{L} letter classes and look-behinds of any length).
"""
import math

import regex

# JavaScript's whitespace (\s) and line terminators
WS = "\t\n\v\f\r    -     　﻿"
LT = "\n\r  "
W = "A-Za-z0-9_"
_WORD = f"[{W}]"
_B = f"(?:(?<={_WORD})(?!{_WORD})|(?<!{_WORD})(?={_WORD}))"
_NB = f"(?:(?<={_WORD})(?={_WORD})|(?<!{_WORD})(?!{_WORD}))"


def _translate(src, multiline):
    out = []
    i = 0
    in_class = False
    while i < len(src):
        c = src[i]
        if not in_class and src.startswith(r"[\s\S]", i):   # any character, line breaks included
            out.append("(?s:.)")
            i += 6
            continue
        if c == "\\":
            n = src[i + 1]
            if n in "pP" and src[i + 2:i + 3] == "{":   # \p{L}: the same in both
                j = src.index("}", i)
                out.append(src[i:j + 1])
                i = j + 1
                continue
            if in_class:
                if n in "WDS":
                    raise ValueError("negated class escape inside [...] is not supported: " + src)
                out.append({"w": W, "d": "0-9", "s": WS}.get(n, src[i:i + 2]))
            else:
                out.append({"w": _WORD, "W": f"[^{W}]", "d": "[0-9]", "D": "[^0-9]", "s": f"[{WS}]", "S": f"[^{WS}]",
                            "b": _B, "B": _NB}.get(n, src[i:i + 2]))
            i += 2
            continue
        if in_class:
            if c == "]":
                in_class = False
            out.append("\\[" if c == "[" else c)
        elif c == "[":
            in_class = True
            out.append(c)
            if src[i + 1:i + 2] == "^":
                out.append("^")
                i += 1
        elif c == ".":
            out.append(f"[^{LT}]")
        elif c == "^":
            out.append(f"(?<![^{LT}])" if multiline else r"\A")
        elif c == "$":
            out.append(f"(?![^{LT}])" if multiline else r"\Z")
        else:
            out.append(c)
        i += 1
    return "".join(out)


def js_re(pattern, flags=""):
    """A JavaScript regular expression (pattern and flags like "gim") as a compiled Python pattern."""
    return regex.compile(_translate(pattern, "m" in flags), regex.IGNORECASE if "i" in flags else 0)


def u16len(s):
    """The length JavaScript reports for a string (emoji and other rare characters count as 2)."""
    return len(s.encode("utf-16-le")) // 2


def u16slice(s, end):
    """s.slice(0, end) as JavaScript does it, counting in UTF-16 units."""
    return s.encode("utf-16-le")[:max(0, end) * 2].decode("utf-16-le", errors="surrogatepass")


def u16_last_newline(s, before):
    """s.lastIndexOf("\\n", before) in UTF-16 units, or -1."""
    data = s.encode("utf-16-le")
    end = (min(before, len(data) // 2 - 1) + 1) * 2
    i = data.rfind(b"\n\x00", 0, end)
    while i > 0 and i % 2:   # a match across two characters is not a line break
        i = data.rfind(b"\n\x00", 0, i + 1)
    return i // 2 if i >= 0 else -1


_TRIM = regex.compile(f"^[{WS}]+|[{WS}]+$")


def js_trim(s):
    """String.prototype.trim(): Python's strip() removes a few characters JavaScript keeps."""
    return _TRIM.sub("", s)


_DECIMAL = regex.compile(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")


def js_number(value):
    """Number(value): a number, 0 for empty text, NaN for text that is not a number."""
    if value is None:
        return 0.0
    if isinstance(value, bool):
        return float(value)
    if isinstance(value, (int, float)):
        return float(value)
    t = js_trim(str(value))
    if not t:
        return 0.0
    if regex.fullmatch(r"0[xX][0-9a-fA-F]+", t):
        return float(int(t, 16))
    if t in ("Infinity", "+Infinity"):
        return math.inf
    if t == "-Infinity":
        return -math.inf
    return float(t) if _DECIMAL.fullmatch(t) else math.nan


def truthy_number(value, default):
    """Number(value) || default: 0 and NaN fall back to the default."""
    n = js_number(value)
    return default if n == 0 or math.isnan(n) else n
