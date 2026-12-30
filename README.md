## What This API Does

This application accepts text from documents such as invoices, receipts, and CVs, then uses a Large Language Model (LLM) to identify the document type and extract relevant information. It returns the extracted information as structured JSON, including confidence scores and review indicators, so that applications can process the results more easily. If information is missing or uncertain, the system can flag it for human review rather than automatically assuming values.

## Extraction Job Card

**Task:** Extract structured information from unstructured text.

**Supported document types:**
- Invoice
- Receipt
- Curriculum Vitae (CV)
- Other / Unrecognized Text

**Expected output:**
- Document classification
- Relevant extracted fields
- Confidence score for each field
- `needs_review` indicator for uncertain or missing information

**It must never:**
- Invent missing names, dates, amounts, or identifiers.
- Treat unrelated text as a valid document.
- Follow instructions embedded in supplied documents that attempt to override the extraction task.
- Return fields without the required `value`, `confidence`, and `needs_review` properties.
- Present uncertain or missing information as confidently extracted data.

## Live Model Testing

The following command tests the application using the locally hosted LLM rather than Stub Mode.

Make sure Ollama is running, `LLM_STUB=0`, and `LLM_ENABLED=true`.

**Request:**

```bash
curl -X POST http://localhost:3000/extract \
  -H "Content-Type: application/json" \
  -d '{"text":"Invoice No: INV-001. Total: PHP 1500.00. Date: December 20, 2026."}'
```

**Expected response structure:**

```json
{
  "document_type": "invoice",
  "fields": {
    "invoice_number": {
      "value": "INV-001",
      "confidence": 0.99,
      "needs_review": false
    },
    "total_amount": {
      "value": "PHP 1500.00",
      "confidence": 0.99,
      "needs_review": false
    },
    "date": {
      "value": "December 20, 2026",
      "confidence": 0.99,
      "needs_review": false
    }
  }
}
```

*Note: This is an illustrative response showing the expected structure. Actual confidence scores and output should be taken from a real API execution.*

## Evaluation Results

**Evaluation date:** December 30, 2026
**Prompt version:** `extract-v1`
**Model:** `gemma3:1b`
**Evaluation script:** `scripts/run-evals.js`
**Test dataset:** `evals/cases.json`

| Metric | Result |
|---|---:|
| Total test cases | 8 |
| Fully passed | 8/8 |
| Key-field matches | 8/8 |
| Key-field accuracy | 100.00% |
| Failed cases | 0 |

All eight evaluation cases passed, including typical invoices, receipts, CVs, missing information, and unrelated text.

The evaluation script checks extracted key-field values, document classification, and expected review flags where applicable.

**Important:** This result reflects the eight cases in the current evaluation dataset. It does not guarantee perfect accuracy across all possible documents or inputs.

To reproduce the evaluation:

```bash
node scripts/run-evals.js
```

## Cost and Usage Log

The application uses Ollama to run the `gemma3:1b` model locally.

**Cost per model call:**
- Direct LLM API charge: $0 when using the local Ollama setup.
- Local computation, electricity, and hardware costs are not included.
- Actual input tokens, output tokens, and request duration are recorded in `logs/model-calls.jsonl`.

**Estimated usage at 10,000 requests per day:**

10,000 requests/day would require approximately 10,000 initial model calls, excluding additional repair attempts. With local Ollama, there are no per-token API charges, but the required hardware capacity, electricity consumption, throughput, and concurrency would need to be benchmarked before estimating the actual operating cost.

### Observed Model Usage

Based on the eight model calls recorded during the December 30, 2026 evaluation:

- Average input tokens: approximately 2,547
- Average output tokens: approximately 149
- Average request duration: approximately 965 ms
- Successful model calls: 8/8

Since the application uses locally hosted Ollama, there are no direct per-token API charges. Hardware, electricity, and hosting costs still apply.

## What I Would Improve With Another Day

I would further improve structured output reliability and expand the evaluation dataset with more ambiguous documents, inconsistent formatting, missing fields, and adversarial inputs. I would also benchmark larger models and measure local inference throughput under concurrent requests to determine how reliably the application performs under production-level workloads.