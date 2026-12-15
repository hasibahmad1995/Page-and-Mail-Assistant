# References

Sources used while designing Page and Mail Assistant and its research agent.
Each one was opened or searched during the work (Nov to Dec 2026). "Used for" says which decision it backs.

## 1. Agent design

| Source | Used for |
|---|---|
| Anthropic (2024). *Building effective agents.* https://www.anthropic.com/engineering/building-effective-agents | Fixed steps with code checks first; agents only where the next step is unknown |
| Anthropic (2025). *How we built our multi-agent research system.* https://www.anthropic.com/engineering/multi-agent-research-system | LLM-judge rubric (facts, citations, completeness, source quality, tool use); early agents picked SEO content farms |
| Willison, S. (2025). Notes on Anthropic's multi-agent research system. https://simonwillison.net/2025/Jun/14/multi-agent-research-system/ | Summary of the above |
| Cemri, M. et al. (2025). *Why Do Multi-Agent LLM Systems Fail?* (NeurIPS 2025). https://arxiv.org/abs/2503.13657 | Multi-agent gains often small; failures come from design (MAST, 14 failure modes) |
| Cognition (2025). *Don't Build Multi-Agents.* https://cognition.ai/blog/dont-build-multi-agents | Splitting context across agents loses decisions; read-only helpers work |
| LangChain (2025). *How and when to build multi-agent systems.* https://blog.langchain.com/how-and-when-to-build-multi-agent-systems | Read-heavy systems are easier than write-heavy ones |
| OpenAI. *A practical guide to building agents.* https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf | Agent loop, tools, guardrails |
| Shao, Y. et al. (2024). *STORM: Assisting in Writing Wikipedia-like Articles From Scratch with LLMs.* https://arxiv.org/abs/2402.14207 | Plan questions first, then research |
| LangChain. *open_deep_research.* https://github.com/langchain-ai/open_deep_research | Reference design for a research agent |
| LangChain docs. *Multi-agent.* https://docs.langchain.com/oss/python/langchain/multi-agent | Framework patterns |
| LangGraph docs. *Interrupts* and *Human-in-the-loop.* https://docs.langchain.com/oss/python/langgraph/interrupts , https://docs.langchain.com/oss/python/langgraph/add-human-in-the-loop | Human approval of a guide |
| LangChain docs. *Tool calling.* https://python.langchain.com/docs/concepts/tool_calling | How the model asks for a search |

## 2. Source trust and credibility

| Source | Used for |
|---|---|
| Wikipedia. *Identifying and using self-published works.* https://www.wikipedia.com/wiki/Wikipedia:USESPS | Self-published sources count only from established experts |
| Search Engine Land (2022). *Google quality rater guidelines: E-E-A-T.* https://searchengineland.com/google-search-quality-rater-guidelines-changes-december-2022-390350 | Trust is the core of E-E-A-T |
| Search Engine Land. *Google raters: AI-generated content can be lowest quality.* https://searchengineland.com/google-quality-raters-content-ai-generated-lowest-quality-454161 | Mass-produced content is untrusted |
| Google Search Central. *Creating helpful, reliable, people-first content.* https://developers.google.com/search/docs/fundamentals/creating-helpful-content | "Who, How, Why" questions |
| NewsGuard. *Website rating process and criteria.* https://www.newsguardtech.com/ratings/rating-process-criteria/ | Named owners and writers, labelled ads, corrections |
| University of Iowa Libraries. *CRAAP test.* https://www.lib.uiowa.edu/research/how-to-evaluate-info/ | Authority and purpose checks |
| Stanford GSE. *Fact-checkers and lateral reading* (Wineburg & McGrew, 2017). https://ed.stanford.edu/news/stanford-scholars-observe-experts-see-how-they-evaluate-credibility-information-online | Fact-checkers judge a site by what others say about it |
| Caulfield, M. & Wineburg, S. (2025). *Learning to Verify.* https://www.aft.org/ae/spring2025/caulfield_wineburg | SIFT and lateral reading |
| UNCG Libraries. *Lateral reading and SIFT.* https://libapps4.uncg.edu/tutorials/module.aspx?t=62&m=115 | SIFT steps |
| LLM news credibility ratings vs experts (PNAS 2025). https://www.pnas.org/doi/10.1073/pnas.2518443122 | LLM ratings agree only moderately with experts |
| Accuracy and political bias of LLM source ratings. https://arxiv.org/abs/2304.00228 | Same question, earlier study |
| Curated retrieval vs open web search (2026). https://arxiv.org/abs/2607.05217 | Open web search cites flagged sources more often |
| RA-RAG: estimating source reliability. https://arxiv.org/abs/2410.22954 | Reliability from agreement between sources |
| Source-aware reranking for RAG. https://arxiv.org/abs/2607.22584 | Ranking by source quality |
| Resolving conflicting evidence in fact-checking. https://arxiv.org/abs/2505.17762 | Handling sources that disagree |
| SourceBench. https://arxiv.org/abs/2602.16942 | Benchmark for source quality |

## 3. Grounding and evaluation

| Source | Used for |
|---|---|
| Min, S. et al. (2023). *FActScore* (NeurIPS 2023). https://nips.cc/virtual/2023/79626 | Checking each claim against its source |
| Liu, N. F. et al. (2023). *Lost in the Middle: How Language Models Use Long Contexts.* https://arxiv.org/abs/2307.03172 | Reading long pages in windows |

## 4. Security and guardrails

| Source | Used for |
|---|---|
| OWASP. *Server-Side Request Forgery Prevention Cheat Sheet.* https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html | Block private addresses, check redirects, connect only to checked IPs (DNS rebinding) |
| HackerOne (2025). *OWASP Top 10 for LLMs 2025.* https://www.hackerone.com/blog/owasp-top-10-llms-2025-how-genai-risks-are-evolving | Prompt injection (LLM01), including through web pages |
| Cloud Security Alliance (2026). *OWASP Top 10 for LLM Applications 2026: what changed.* https://cloudsecurityalliance.org/articles/the-owasp-top-10-for-llm-applications-2026-what-changed-and-why-it-matters | Excessive agency moved to number 3 |
| Hines, K. et al. (2024). *Defending Against Indirect Prompt Injection Attacks With Spotlighting.* https://arxiv.org/abs/2403.14720 | Marking page text as data |
| OpenAI. *Agents SDK: Guardrails.* https://openai.github.io/openai-agents-python/guardrails/ | Input and output guardrails, tripwires |
| Google. *Safe Browsing API v4.* https://developers.google.com/safe-browsing/v4 | Known malware and phishing check (non-commercial use) |
| abuse.ch. *URLhaus API.* https://urlhaus.abuse.ch/api/ | Alternative malicious-URL check |
| IETF (2022). *RFC 9309: Robots Exclusion Protocol.* https://www.rfc-editor.org/rfc/rfc9309 | robots.txt rules in the fetcher |

## 5. Human vs AI writing

| Source | Used for |
|---|---|
| Wikipedia. *Signs of AI writing.* https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing | Patterns that give AI text away |
| TechCrunch (2025). *The best guide to spotting AI writing comes from Wikipedia.* https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/ | Context for the above |
| Kobak, D. et al. (2024). *Delving into ChatGPT usage in academic writing through excess vocabulary.* https://arxiv.org/abs/2406.07016 | Words that became more common after ChatGPT |
| Reinhart, A. et al. (2024). *Do LLMs write like humans?* (PNAS 2025). https://arxiv.org/abs/2410.16107 | Grammar and style differences |
| *Catch Me If You Can? Not Yet: LLMs struggle to imitate everyday writing styles* (EMNLP 2025). https://arxiv.org/abs/2509.14543 | Models fail to copy a person's style |
| Liang, W. et al. (2023). *GPT detectors are biased against non-native English writers.* https://arxiv.org/abs/2304.02819 | Why not to rely on AI detectors |
| *Suppressing Pink Elephants with Direct Principle Feedback* (2024). https://arxiv.org/abs/2402.07896 | "Do not say X" instructions can backfire |
| Ironic negation in transformer models (2025). https://arxiv.org/abs/2511.12381 | Same point |
| Times Higher Education. *"Flowery language" in abstracts.* https://www.timeshighereducation.com/node/737694 | AI style in academic text |

## 6. Why it matters (AI-written applications)

| Source | Used for |
|---|---|
| TopResume. *AI in hiring survey.* https://topresume.com/career-advice/ai-in-hiring-survey | Recruiters notice AI-written applications |
| University of Alberta (2026). *What employers really want: 2025 hiring survey.* https://www.ualberta.ca/en/youalberta/2026/01/what-employers-really-want-findings-from-the-career-centres-2025-hiring-survey.html | Same |
| Enago. *Pitfalls of ChatGPT for PhD applications.* https://www.enago.com/academy/chatgpt-drawbacks-phd-application/ | Same, for academic applications |
| Coursera. *AI cover letter red flags.* https://www.coursera.org/articles/ai-cover-letter-red-flags-recruiters-spot-fast-video | Same |

## 7. Email-writing guidance (earlier research for the fixed rules)

| Source |
|---|
| Queen's University. *Contacting supervisors.* https://www.queensu.ca/grad-postdoc/graduate-studies/supervision/contacting-supervisors |
| Deakin University. *How to approach a potential PhD supervisor.* https://www.deakin.edu.au/study-research-and-career-stories/research/how-to-approach-a-potential-phd-supervisor |
| University of Göttingen. *Dos and don'ts for PhD applications.* https://uni-goettingen.de/en/501430.html |
| McMaster University (Bolker). *Advice on letters to professors.* https://math.mcmaster.ca/~bolker/letters.html |
| Imperial College. *Checklist before contacting a supervisor.* https://imperial.ac.uk/aeronautics/fluiddynamics/ChernyshenkoResearch/wantPhD.php |
| Academic Positions. *How to email a potential supervisor.* https://academicpositions.com/career-advice/how-to-email-a-potential-supervisor |
| MIT ISO. *Cold emailing.* https://iso.mit.edu/americanisms/cold-emailing/ |
| WashU Career Center. *Thank-you notes and follow-up.* https://careers.washu.edu/thank-you-note-follow-up/ |
| Fortune (2016). *Boomerang email length study.* https://fortune.com/2016/03/02/ignored-emails-communication-work |
| LHH. *Job application email guidelines.* https://lhh.com/lu/en/our-insights/job-application-email-guidelines |
| Karrierebibel. *E-Mail-Bewerbung.* https://karrierebibel.de/anschreiben-e-mail-bewerbung |
| karriere.at. *Bewerbung per Mail.* https://www.karriere.at/blog/bewerbung-mail.html |

## 8. Search, models and routing

| Source | Used for |
|---|---|
| Tavily. *API credits* and *Rate limits.* https://docs.tavily.com/documentation/api-credits.md , https://docs.tavily.com/documentation/rate-limits.md | Search costs and limits |
| Tavily. *Understanding HTTP errors.* https://help.tavily.com/articles/8645538886-understanding-http-errors | 429 vs 432/433 handling |
| LangChain. *SearxNG integration.* https://docs.langchain.com/oss/python/integrations/providers/searx | Fallback search |
| The Register (2025). *Bing Search APIs retired.* https://www.theregister.com/2025/05/15/bing_search_apis_retired/ | Why Bing was not an option |
| Firecrawl. *Google Search JSON API shutdown.* https://www.firecrawl.dev/blog/google-search-json-api-alternative | Why Google search API was not an option |
| OpenRouter. *Rate limits* and *Prompt caching.* https://openrouter.ai/docs/api/reference/limits , https://openrouter.ai/docs/features/prompt-caching | Model access and cost |
| Evaluating Small Language Models for Front-Door Routing (2026). https://arxiv.org/abs/2604.02367 | AI router design |
| Toward Super Agent System with Hybrid AI Routers. https://arxiv.org/abs/2504.10519 | Same |
| Aurelio. *Semantic Router docs.* https://docs.aurelio.ai/semantic-router/get-started/quickstart | Routing by meaning |

## Concepts named without a single source

- Goodhart's law: a number used as a target stops being a good measure. It explains why telling the model "2 sites needed" led to padded evidence.
- OWASP API Security Top 10, "Unrestricted Resource Consumption", and OWASP LLM Top 10, "Unbounded Consumption": the reason for the 2 MB and time limits. Named from memory; the OWASP pages themselves were not opened.
