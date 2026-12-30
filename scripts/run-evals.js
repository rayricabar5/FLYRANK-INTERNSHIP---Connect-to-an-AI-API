import { readFile } from "node:fs/promises";

const EVAL_FILE = new URL("../evals/cases.json", import.meta.url);
const ENDPOINT = "http://localhost:3000/extract";

const cases = JSON.parse(
    await readFile(EVAL_FILE, "utf-8")
);

let passed = 0;
let keyFieldMatches = 0;
const failures = [];

function normalize(value) {
    if (value === null || value === undefined) {
        return null;
    }

    return String(value).trim().toLowerCase();
}

for (const testCase of cases) {
    try {
        const response = await fetch(ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                text: testCase.text
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();

        const actualField = result.fields?.[testCase.key_field];
        const actualValue = actualField?.value ?? null;

        const keyFieldPassed =
            normalize(actualValue) === normalize(testCase.expected_value);

        const documentTypePassed =
            result.document_type === testCase.expected_document_type;

        const reviewPassed =
            testCase.expected_needs_review === undefined ||
            actualField?.needs_review === testCase.expected_needs_review;

        if (keyFieldPassed) {
            keyFieldMatches++;
        }

        const casePassed =
            keyFieldPassed &&
            documentTypePassed &&
            reviewPassed;

        if (casePassed) {
            passed++;
            console.log(`PASS: ${testCase.id}`);
        } else {
            console.log(`FAIL: ${testCase.id}`);

            failures.push({
                id: testCase.id,
                expected_document_type: testCase.expected_document_type,
                actual_document_type: result.document_type,
                expected_value: testCase.expected_value,
                actual_value: actualValue,
                expected_needs_review: testCase.expected_needs_review,
                actual_needs_review: actualField?.needs_review
            });
        }

    } catch (error) {
        console.log(`ERROR: ${testCase.id} — ${error.message}`);

        failures.push({
            id: testCase.id,
            error: error.message
        });
    }
}

const total = cases.length;
const keyFieldPercentage = (keyFieldMatches / total) * 100;

console.log("\n========== EVALUATION RESULTS ==========");
console.log(`Total cases: ${total}`);
console.log(`Fully passed: ${passed}/${total}`);
console.log(`Key-field matches: ${keyFieldMatches}/${total}`);
console.log(`Key-field accuracy: ${keyFieldPercentage.toFixed(2)}%`);

console.log("\nFailed cases:");

if (failures.length === 0) {
    console.log("None");
} else {
    console.log(JSON.stringify(failures, null, 2));
}

console.log("========================================");
