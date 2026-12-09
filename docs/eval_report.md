# SchemeSetu Evaluation Report (50 Profiles + 50 Queries)

## 1. Deterministic Eligibility Engine (50 Citizen Profiles)
- **Profiles Tested:** 50
- **Rule/Status Assertions Checked:** 264
- **Assertions Passed:** 264 / 264
- **Accuracy:** 100.0%
- **Total Evaluation Time (50 x 30 schemes):** 25.8 ms

## 2. Multilingual RAG Retriever (50 Queries: Hindi, Hinglish, English)
- **Queries Tested:** 50
- **Embedding Model Active (`paraphrase-multilingual-MiniLM-L12-v2` + ChromaDB):** True
- **Top-1 Accuracy (Hit@1):** 42/50 (84.0%)
- **Top-3 Recall (Hit@3):** 49/50 (98.0%)
- **Mean Reciprocal Rank (MRR@3):** 0.907
- **Avg Retrieval Latency:** 37.6 ms / query

### Language Breakdown
| Language | Queries | Hit@1 | Hit@3 |
| --- | ---: | ---: | ---: |
| hi | 17 | 13/17 (76.5%) | 16/17 (94.1%) |
| hinglish | 17 | 15/17 (88.2%) | 17/17 (100.0%) |
| en | 16 | 14/16 (87.5%) | 16/16 (100.0%) |

### RAG Top-3 Misses
- [hi] 'लाड़ली बहना योजना मध्य प्रदेश की पात्रता क्या है?' -> got ['mp-cm-kisan-kalyan', 'pmay-gramin', 'mp-sambal'], expected ['ladli-behna']
