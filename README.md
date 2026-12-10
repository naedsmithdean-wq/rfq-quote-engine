# RFQ PDF to Excel quote draft (n8n + AI)

A sales desk gets requests for quotation (RFQs) as PDFs and retypes every line by hand: product code, quantity, price, one line at a time. This n8n workflow reads the RFQ, matches every line to the catalogue, takes prices only from the approved price table, and returns an Excel quote draft that a person approves.

![Overview](media/overview.png)

**Demo video (74 s):** [media/demo_74s.mp4](media/demo_74s.mp4)

> Own demo build on synthetic sample documents, not client work. The full workflow is not published here; this repository holds a case study, the demo video, test results and one small piece of the code (the AI output guard) with its tests.

## How it works

1. **RFQ PDF comes in** through an authenticated webhook.
2. **Lines are read.** A document in the agreed layout is read by plain rules; other layouts go to an AI step that drafts the lines. Every line keeps its source row.
3. **Match and price.** Every code is matched exactly against the catalogue. Prices come only from the approved price table, never from the AI.
4. **Excel quote draft out**, with OK / REVIEW per line and an approval sheet that shows the full source text, so a person checks every line before anything is sent.

![Flow](media/flow.png)

Clear error answers instead of a wrong quote: no file (HTTP 400), unreadable PDF or wrong layout (HTTP 422), processing error (HTTP 500, never a half-built file).

## Input and output

| Input: text-based RFQ PDF | Output: RFQ with 8 planted traps |
|---|---|
| ![Input](media/input.png) | ![Traps](media/output_traps.png) |

Rules the workflow keeps:
- no guessed prices and no product substitutions;
- ambiguous quantities ("1,000" vs "1.000"), unit mismatches, duplicate codes and missing prices go to REVIEW with a reason;
- any REVIEW line blocks the total;
- money is exact (0.925 x 1000 m = 925.00).

## Results (n8n Cloud test runs, synthetic data)

- **Clean RFQ:** 7 of 7 lines priced, total GBP 1,563.10, status COMPLETE.
- **RFQ with 8 planted traps:** all 8 held for REVIEW with a reason, total blocked.
- **AI version:** 5 of 5 sample documents read correctly in a real AI run, about 0.01-0.04 USD per document; the AI gave no prices, every price came from the price table.
- **58 planted traps in tests:** 0 auto-approved, 0 hidden from review.
- **Regression tests:** 22 of 22 pass on the final code, earlier versions fail them. Output: [results/regression_tests.txt](results/regression_tests.txt)
- **Review:** several rounds by separate AI reviewers that attacked the code with their own inputs; every defect found was fixed and turned into a test.

![Tests](media/tests.png)

## Code sample: the AI output guard

The AI step is only allowed to read lines from the RFQ. [`src/validate_ai_lines.js`](src/validate_ai_lines.js) checks every AI answer before it is used: valid JSON, a positive numeric quantity, a description, a confidence score. Any price the AI returns is dropped and flagged, and any broken answer stops the run with a clear error instead of producing a wrong quote.

```
node tests/validate_ai_lines.test.js
```

12 tests, no dependencies. A deliberately broken copy of the guard (accepting a zero quantity) fails them.

Example input and output: [`examples/sample_rfq.txt`](examples/sample_rfq.txt) and [`examples/sample_quote_draft.csv`](examples/sample_quote_draft.csv).

## Limits

- The output is a draft for a person to approve, not a final quotation.
- Tested on my own sample documents, not on real customer PDFs.
- Text-based PDFs only (no OCR in this version); no ERP integration, no automatic emails, no currency conversion.

## Built with

n8n (webhook, Code nodes, Data Tables, Excel output), an LLM step for non-standard layouts, JavaScript tests. Built with AI coding agents that I directed and checked; testing and fixes are my responsibility.

**Nikola Karanovic** · AI automation and AI builder · Novi Sad, Serbia (CET) · [LinkedIn](https://www.linkedin.com/in/nikola-karanovic-ai/)
