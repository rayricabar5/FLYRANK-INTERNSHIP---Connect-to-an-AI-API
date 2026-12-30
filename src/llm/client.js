import OpenAI from "openai";

const client = new OpenAI({
    baseURL: process.env.LLM_BASE_URL,
    apiKey: process.env.LLM_API_KEY,

    timeout: 30000,

    maxRetries: 0
});

export default client;