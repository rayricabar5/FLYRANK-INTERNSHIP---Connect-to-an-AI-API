import express from "express";
import { readFile,appendFile, mkdir } from "node:fs/promises";
import { callModelWithRetry } from "../llm/retry.js";
import {
    extractInputSchema,
    extractOutputSchema,
} from "../llm/schema.js"

const router = express.Router();

function parseModelResponse(rawOutput) {
    const start = rawOutput.indexOf("{");
    const end = rawOutput.lastIndexOf("}");

    if (start === -1 || end === -1 || end < start) {
        throw new Error("No JSON object found in model response");
    }

    const jsonText = rawOutput.slice(start, end + 1);

    return JSON.parse(jsonText);
};

function validateModelResponse(rawOutput) {
    const parsed = parseModelResponse(rawOutput);
    const validation = extractOutputSchema.safeParse(parsed);

    if (!validation.success) {
        throw new Error(
            JSON.stringify(validation.error.issues)
        )
    }

    return validation.data
};

// async function callModel(messages) {
//     const completion = await client.chat.completions.create({
//        model: process.env.LLM_MODEL,
//        temperature: 0.2,
//        messages 
//     });

//     return completion.choices[0].message.content ?? "";
// };

router.post("/", async (req, res) => {
    const inputValidation = extractInputSchema.safeParse(req.body);

    if(!inputValidation.success){
        return res.status(400).json({
            error: "Invalid Request",
            details: inputValidation.error.issues.map(issue => ({
                field: issue.path.join(".") || "body",
                message: issue.message
            }))
        });
    }

    if (process.env.LLM_ENABLED !== "true") {
        return res.status(503).json({
            error: "AI extraction is currently disabled"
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
        
        const output = extractOutputSchema.safeParse(stubResponse);

        if (!output.success) {
            return res.status(500).json({
                error: "Invalid stub response"
            });
        }

        return res.status(200).json(output.data);
    }
    try {
        const systemPrompt = await readFile(
            new URL("../../prompts/extract-v1.md", import.meta.url), "utf-8"
        );

        const userMessage = JSON.stringify({
            text: inputValidation.data.text
        });

        const originalMessages = [
            {
                role: "system",
                content: systemPrompt
            },
            {
                role: "user",
                content: userMessage
            }
        ]

        const completion = await callModelWithRetry(originalMessages, {
            isRepair: false,
            promptVersion: "extract-v1"
        });

        let rawOutput = completion.choices[0].message.content ?? "";

        let validatedOutput;

        try {
            validatedOutput = validateModelResponse(rawOutput);
        } catch (firstError) {
            const repairMessages = [
                ... originalMessages,
                {
                    role: "assistant",
                    content: rawOutput
                },  
                {
                    role: "user",
                    content: JSON.stringify({
                        broken_output: rawOutput,
                        validation_error: firstError.message,
                        instruction: "Your previous JSON response failed schema validation. Correct EVERY field object. Each field must contain exactly three properties: value, confidence, and needs_review. Preserve all correctly extracted values. Do not omit metadata from any field, especially skills. Return only valid JSON without Markdown code fences or explanations."
                    })
                }
            ];

            const repairCompletion = await callModelWithRetry(
                repairMessages,
                {
                    isRepair: true,
                    promptVersion: "extract-v1"
                }
            );

            rawOutput = repairCompletion.choices[0].message.content ?? "";

            try {
                validatedOutput = validateModelResponse(rawOutput);
            } catch (secondError) {
                const quarantineRecord = {
                    timestamp: new Date().toISOString(),
                    prompt_version: "extract-v1",
                    input: inputValidation.data.text,
                    raw_output: rawOutput,
                    error: secondError.message
                }

                const logsDirectory = new URL("../../logs/", import.meta.url);

                await mkdir(logsDirectory, {recursive: true});

                await appendFile(
                    new URL("../../logs/quarantine.jsonl", import.meta.url),
                    JSON.stringify(quarantineRecord) + "\n",
                    "utf-8"
                );

                return res.status(422).json({
                    error: "The model returned an invalid response after one repair attempt",
                    details: secondError.message
                });
            };
        }
            return res.status(200).json(validatedOutput);

        } catch (error) {
            console.error("Extraction error: ", error.message);

            if (
                error.name === "APIConnectionTimeoutError" ||
                error.code === "ETIMEOUT"
            ) {
                return res.status(504).json({
                    error: "AI Provider took too long to respond. Please try again."
                });
            }

            if (error.status === 401 || error.status === 403) {
                return res.status(502).json({
                    error: "AI Provider authentication failed. Check your API credentials."
                });
            }

            if (error.status === 400) {
                return res.status(502).json({
                    error: "The AI provider rejected the request."
                });
            }

            if (error.status === 429) {
                return res.status(503).json({
                    error: "The AI provider is currently rate-limiting requests. Please try again later."
                });
            }

            if (error.status >= 500 && error.status <= 599) {
                return res.status(502).json({
                    error: "The AI provider is temporarily unavailable."
                });
            }

            return res.status(502).json({
                error: "Unable to process the extraction request."
            });

        }
    }
);

export default router;