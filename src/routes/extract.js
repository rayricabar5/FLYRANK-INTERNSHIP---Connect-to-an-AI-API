import express from "express";
import {
    extractInputSchema,
    extractOutputSchema,
} from "../llm/schema.js"

const router = express.Router();

router.post("/", (req, res) => {
    const validation = extractInputSchema.safeParse(req.body);

    if(!validation.success){
        return res.status(400).json({
            error: "Invalid Request",
            details: validation.error.issues.map(issue => ({
                field: issue.path.join(".") || "body",
                message: issue.message
            }))
        });
    }

    if (process.env.LLM_STUB === "1"){
        const stubResponse = {
            document_type: "invoice",
            fields: {
                invoice_number: {
                    value: "INV-001",
                    confidence: 0.99,
                    needs_review: false
                },
                total_amount: {
                    value: "PHP 1500.00",
                    confidence: 0.98,
                    needs_review: false
                }
            }
        };

        const output = extractOutputSchema.parse(stubResponse);

        return res.status(200).json(output);
    }

    return res.status(501).json({
        error: "LLM integration not implemented yet"
    });
});

export default router;