import { appendFile, mkdir } from "node:fs/promises";
import client from "./client.js"

function sleep(ms){
    return new Promise(resolve => setTimeout(resolve, ms));
}

function getRetryAfter(error) {
    const headers = error.headers

    if (!headers) return null;

    const value =
        headers.get?.("retry-after") ??
        headers["retry-after"] ??
        headers["Retry-After"];

    if (!value) return null;

    const seconds = Number(value);

    if (Number.isFinite(seconds)){
        return Math.max(0, seconds * 1000);
    }

    const date = Date.parse(value);

    if (!Number.isNaN(date)){
        return Math.max(0, date - Date.now())
    }

    return null;
}

function shouldRetry(error) {
    if (error.name === "APIConnectionTimeoutError") {
        return true;
    }

    const status = error.status;

    return status === 429 || (status >= 500 && status <= 599);
}

async function logModelCall(record) {
    const logsDirectory = new URL("../../logs/", import.meta.url);

    await mkdir(logsDirectory, { recursive: true });

    await appendFile(
        new URL("../../logs/model-calls.jsonl", import.meta.url),
        JSON.stringify(record) + "\n",
        "utf-8"
    );
}

async function safeLogModelCall(record) {
    try {
        await logModelCall(record);
    } catch (error) {
        console.error("Unable to write model call log:", error.message);
    }
}

export async function callModelWithRetry(
    messages,
    { isRepair = false, promptVersion = "extract-v1" } = {}
) {
    const maxRetries = 3;

    for (let attempt = 0; attempt<= maxRetries; attempt ++) {
        const startTime = Date.now()

        try {
            const completion = await client.chat.completions.create({
                model: process.env.LLM_MODEL,
                temperature: 0.2,
                messages
            });

            const duration= Date.now() - startTime;

            await safeLogModelCall({
                timestamp: new Date().toISOString(),
                prompt_version: promptVersion,
                model: process.env.LLM_MODEL,
                input_tokens: completion.usage?.prompt_tokens ?? null,
                output_tokens: completion.usage?.completion_tokens ?? null,
                duration_ms: duration,
                needed_repair: isRepair,
                attempt: attempt + 1,
                success: true
            });

            return completion

        } catch (error) {

            const duration= Date.now() - startTime;

            try {
                await safeLogModelCall({
                    timestamp: new Date().toISOString(),
                    prompt_version: promptVersion,
                    model: process.env.LLM_MODEL,
                    input_tokens: null,
                    output_tokens: null,
                    duration_ms: duration,
                    needed_repair: isRepair,
                    attempt: attempt + 1,
                    success: false,
                    error: error.message,
                    status: error.status ?? null
                });
            } catch (logError) {
                console.error("Unable to write model call log:", logError.message);
            }

            if (!shouldRetry(error) || attempt === maxRetries) {
                throw error;
            }

            const retryAfter = error.status === 429
                ? getRetryAfter(error)
                : null;

            const backoff = 1000 * (2 ** attempt);
            const jitter = Math.random() * 250;

            const delay = retryAfter ?? (backoff + jitter);

            console.log(`LLM retry ${attempt + 1}/${maxRetries} in ${Math.round(delay)}ms`);

            await sleep(delay);
        }
    }
}

