import { z } from "zod";

export const extractInputSchema = z.object({
    text: z.string().trim()
        .min(1, "Text is required")
        .max(2000, "Text must be less than 2000 characters"),
}).strict();

const extractedFieldSchema = z.object({
    value: z.string().nullable(),
    confidence: z.number().min(0).max(1),
    needs_review: z.boolean(),
}).strict();

export const extractOutputSchema = z.object({
    document_type: z.enum(["receipt", "invoice", "cv", "other"]),
    fields: z.record(z.string(), extractedFieldSchema)
}).strict();