"""Tests the answer-or-email router with real models. The decision code is the server's own (server/graph.py: the router
with the tool or the marker, the email step, reading the email).

usage: server\\.venv\\Scripts\\python tests\\answer-or-email-v2\\run_router.py <config> [runs]
configs: qwen-tools | qwen-marker | phi3 | qwen-router
Replies are appended to results/replies-<config>.jsonl; a rerun skips messages already done. The messages are in
cases.json (the same 125 as in the first run, made with the JavaScript version on 29 Oct).
The first three results files were made while a word check still sent clear email requests past the router (removed
29 Nov); qwen-router is the same as qwen-tools without it.
"""
import asyncio
import json
import re
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from server import llm, routing  # noqa: E402
from server.email_parse import extract_email  # noqa: E402
from server.graph import _answer, chat_flow  # noqa: E402
from server.models import ChatRequest  # noqa: E402

CONFIGS = {
    "qwen-tools": {"model": "qwen3:8b", "win": 16384, "marker": False},
    "qwen-marker": {"model": "qwen3:8b", "win": 16384, "marker": True},   # as if the model had no tool support
    "phi3": {"model": "phi3:latest", "win": 8192, "marker": False},      # tries the tool, gets refused, uses the marker
    "qwen-router": {"model": "qwen3:8b", "win": 16384, "marker": False},  # every message decided by the router
}
BASE = "http://localhost:11434/v1"
HERE = Path(__file__).parent
DATA = json.loads((HERE / "cases.json").read_text(encoding="utf-8"))
THINK = re.compile(r"<think>[\s\S]*?</think>")

calls = []


def make_call_llm(cfg):
    """The request as in the first run: temperature 0.5; phi3 through Ollama's own endpoint so it can run with an 8k
    window (at 16k it does not fit in this laptop's memory). Same messages, same tools."""
    async def call_llm(settings, messages, tools=None):
        calls.append(bool(tools))
        async with httpx.AsyncClient(timeout=600) as client:
            if cfg["model"].startswith("phi3"):
                res = await client.post("http://localhost:11434/api/chat", json={
                    "model": cfg["model"], "messages": messages, "stream": False,
                    "options": {"temperature": 0.5, "num_ctx": cfg["win"]}, **({"tools": tools} if tools else {})})
                if res.status_code >= 400:
                    raise llm.LlmError(status=res.status_code, body=res.text[:1000])
                d = res.json()["message"]
            else:
                res = await client.post(BASE + "/chat/completions", json={
                    "model": cfg["model"], "messages": messages, "temperature": 0.5, **({"tools": tools} if tools else {})})
                if res.status_code >= 400:
                    raise llm.LlmError(status=res.status_code, body=res.text[:1000])
                d = res.json()["choices"][0]["message"]
        content = THINK.sub("", d.get("content") or "").strip()
        tool_calls = [t["function"]["name"] for t in d.get("tool_calls") or [] if t.get("function")]
        if not content and not tool_calls:
            raise llm.LlmError("empty")
        return {"content": content, "tool_calls": tool_calls, "usage": None}
    return call_llm


def where(kind, reply):
    if kind == "email" and extract_email(reply):
        return "draft"
    return "email in chat" if _answer(reply)["offer_draft"] else "chat answer"


async def main(name, runs):
    cfg = CONFIGS[name]
    llm.call_llm = make_call_llm(cfg)
    if cfg["marker"]:
        routing.no_tools.add(BASE + "|" + cfg["model"])
    out = HERE / "results" / ("replies-" + name + ".jsonl")
    done = set()
    if out.exists():
        done = {(r["run"], r["text"]) for r in map(json.loads, out.read_text(encoding="utf-8").splitlines()) if r}
    print("=== %s (%s, window %d) ===" % (name, cfg["model"], cfg["win"]))
    for run in range(runs):
        for c in DATA["cases"]:
            if (run, c["text"]) in done:
                continue
            req = ChatRequest.model_validate({
                "settings": {"baseUrl": BASE, "model": cfg["model"], "profile": DATA["profile"]},
                "ctxWindow": cfg["win"], "page": DATA["page"], "text": c["text"],
                "messages": c["history"] + [{"role": "user", "content": c["text"]}],
                "draft": DATA["draft"] if c["draftOpen"] else {}, "files": [{"name": "cv.pdf", "kind": "cv", "text": DATA["cv"]}]})
            calls.clear()
            t = time.time()
            base = {"cfg": name, "run": run, "group": c["group"], "expect": c["expect"], "text": c["text"]}
            try:
                s = await chat_flow.ainvoke({"ctx": req, "text": c["text"]})
                kind = s["result"]["kind"]
                w = where(kind, s["reply"])
                ok = None if c["expect"] == "x" else (w == "draft" if c["expect"] == "e" else w == "chat answer")
                row = {**base, "draftOpen": c["draftOpen"], "kind": kind, "route": s["route"], "where": w, "ok": ok, "calls": len(calls), "ms": round((time.time() - t) * 1000),
                       "reply": s["reply"]}
            except llm.LlmError as e:
                row = {**base, "error": str(e) + (" " + e.body[:200] if e.body else ""), "ok": False, "calls": len(calls),
                       "ms": round((time.time() - t) * 1000)}
                # a cut-off or aborted request can leave the model writing nonsense until it is reloaded (seen with phi3)
                async with httpx.AsyncClient() as client:
                    await client.post("http://localhost:11434/api/generate", json={"model": cfg["model"], "keep_alive": 0})
            with out.open("a", encoding="utf-8") as f:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
            mark = "  ~ " if row["ok"] is None else " ok " if row["ok"] else "FAIL"
            print("%s | %-6s | %-13s | %4ds | %s | %s" % (mark, row.get("route", "-"), row.get("where") or row.get("error"),
                                                       row["ms"] // 1000, c["group"], c["text"]))
    print("DONE")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")   # messages with emoji, on the Windows console
    if len(sys.argv) < 2 or sys.argv[1] not in CONFIGS:
        sys.exit("config? " + " | ".join(CONFIGS))
    asyncio.run(main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1))
