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
