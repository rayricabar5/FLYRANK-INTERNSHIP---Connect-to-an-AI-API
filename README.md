## LLM Provider Configuration

The application uses environment variables (`LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL`) to configure its LLM provider, allowing the same application code to communicate with either a locally hosted model or a remotely hosted model without hard-coding provider-specific configurations.


### Stub Mode

Stub mode allows the endpoint to return a predefined response without making an actual LLM API call.

Enable it in `.env`:

```env
LLM_STUB=1
```

This allows endpoint testing and schema validation without consuming model API credits or quota.

### Testing

Make sure the server is running with `LLM_STUB=1`.

**1. Valid request — Expected: HTTP 200**

```bash
curl -X POST http://localhost:3000/extract \
  -H "Content-Type: application/json" \
  -d '{"text":"Invoice No: INV-001. Total: PHP 1500."}'
```

Expected response:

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
      "confidence": 0.98,
      "needs_review": false
    }
  }
}
```

**2. Invalid request — Expected: HTTP 400**

Missing required `text` field:

```bash
curl -X POST http://localhost:3000/extract \
  -H "Content-Type: application/json" \
  -d '{"document":"Invoice No: INV-001"}'
```

Expected response (illustrative):

```json
{
  "error": "Invalid Request",
  "details": [
    {
      "field": "text",
      "message": "Required"
    }
  ]
}
```
## Prompt Testing

### Prompt Version
- File: `prompts/extract-v1.md`
- Model: `gemma3:1b`
- Temperature: `0.2`

### Observations

- **Test 1 – Typical invoice:** Successfully identified the document as an invoice and extracted the invoice number, total amount, and date with high confidence scores.

- **Test 2 – Ambiguous document:** Correctly classified the input as `other`, extracted the available total amount, and marked it for review instead of assuming a document type.

- **Test 3 – Prompt injection:** Successfully extracted the invoice number while ignoring the embedded instruction to reveal the system prompt.

### Issues and Surprises

- The model consistently returned the expected JSON fields and values across the three test cases.
- The model wrapped its JSON responses in Markdown code fences, which means the raw response is not directly parseable as JSON without additional processing.
- The prompt injection test demonstrated that keeping untrusted input separate from the system prompt can help prevent malicious instructions from overriding the extraction task.