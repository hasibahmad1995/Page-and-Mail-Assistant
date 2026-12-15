"""Stage 2, step 3: questions first, then the research loop. Prints what happened and saves the run.

Uses up to 6 Tavily credits. The run is saved in data/runs/ (git-ignored), so later steps reuse the same pages.
"""
import ast
import json
import time
from datetime import datetime

from langchain_core.messages import AIMessage, ToolMessage

from agent.config import ROOT
from agent.llm import MODEL
from agent.research import make_research_agent, plan_questions
from agent.runs import SLUGS, slug_from_args
from agent.tools import make_search_tool

SLUG = slug_from_args()          # python step3.py natural-writing  (default: reference-request)
KIND = SLUGS[SLUG]


def cost_of(m) -> float:
    return ((m.response_metadata or {}).get("token_usage") or {}).get("cost") or 0


t0 = time.perf_counter()
questions, raw = plan_questions(KIND)
t_questions = time.perf_counter() - t0
cost = cost_of(raw)
tokens_in, tokens_out = raw.usage_metadata["input_tokens"], raw.usage_metadata["output_tokens"]
print("THE QUESTIONS\n")
for i, q in enumerate(questions, 1):
    print(f"{i}. {q}")

search_tool, pages = make_search_tool()
agent = make_research_agent(KIND, questions, search_tool)
t1 = time.perf_counter()
state = agent.invoke({"messages": [{"role": "user", "content": f"Research this: {KIND}"}]})

searches = []
print("\nWHAT HAPPENED, IN ORDER\n")
for m in state["messages"]:
    if isinstance(m, AIMessage):
        cost += cost_of(m)
        tokens_in += (m.usage_metadata or {}).get("input_tokens", 0)
        tokens_out += (m.usage_metadata or {}).get("output_tokens", 0)
        for call in m.tool_calls:
            print(f"model asks: search {call['args'].get('query')!r}")
            searches.append({"query": call["args"].get("query"), "id": call["id"]})
    elif isinstance(m, ToolMessage):
        try:
            data = json.loads(m.content)
        except ValueError:
            try:
                data = ast.literal_eval(m.content)
            except (ValueError, SyntaxError):
                data = None
        for s in searches:
            if s["id"] == m.tool_call_id:
                s["urls"] = [r["url"] for r in data["results"]] if isinstance(data, dict) and "results" in data else []
                s["ran"] = isinstance(data, dict) and "results" in data
        if isinstance(data, dict) and "results" in data:
            print(f"  code ran it: {len(data['results'])} new pages, {len(data['already_sent'])} repeats skipped")
            for r in data["results"]:
                print(f"    - {r['url']}  ({len(r['text'])} characters)")
        else:
            print(f"  code did not run it: {m.content[:200]}")

t_search = time.perf_counter() - t1
summary = state["messages"][-1].content
ran = sum(1 for s in searches if s.get("ran"))
print(f"\nsearches run: {ran}")
print(f"tokens: {tokens_in} in, {tokens_out} out")
print(f"cost of the model: US${cost:.5f}")
print(f"TIME: questions {t_questions:.0f} s, search loop {t_search:.0f} s")

run = {"kind": KIND, "when": datetime.now().isoformat(timespec="seconds"), "model": MODEL,
       "questions": questions, "searches": [{k: v for k, v in s.items() if k != "id"} for s in searches],
       "pages": pages, "summary": summary, "cost_usd": cost, "tokens": {"in": tokens_in, "out": tokens_out},
       "seconds": {"questions": round(t_questions), "search": round(t_search)}}
out = ROOT / "data" / "runs" / f"{SLUG}-{datetime.now():%Y%m%d-%H%M%S}.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(run, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"saved: {out.relative_to(ROOT)}  ({len(pages)} pages)")

print("\nTHE MODEL'S FINAL SUMMARY\n")
print(summary)
