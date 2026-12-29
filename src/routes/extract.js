import express from "express";
import { readFile } from "node:fs/promises";
import client from "../llm/client.js";
import {
    extractInputSchema,
    extractOutputSchema,
} from "../llm/schema.js"

const router = express.Router();

router.post("/", async (req, res) => {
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

        

        // const output = extractOutputSchema.parse(stubResponse);

        // return res.status(200).json(output);
    }

    // return res.status(501).json({
    //     error: "LLM integration not implemented yet"
    // });

    const systemPrompt = await readFile(
        new URL("../../prompts/extract-v1.md", import.meta.url), "utf-8"
    );

    const completion = await client.chat.completions.create({
        model: process.env.LLM_MODEL,
        temperature: 0.2,
        messages: [
            {
                role: "system",
                content: systemPrompt
            },
            {
                role: "user",
                content: JSON.stringify({
                    text: validation.data.text
                })
            }
        ]
    });

    const result = completion.choices[0].message.content;

    return res.status(200).send(result);
});

export default router;