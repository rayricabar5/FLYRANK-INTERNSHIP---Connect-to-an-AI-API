function shouldRetry(error) {
    if (error.name === "APIConnectionTimeoutError") {
        return true;
    }

    const status = error.status;

    return status === 429 || (status >= 500 && status <= 599);
}

const testCases = [
    { name: "Timeout", error: { name: "APIConnectionTimeoutError" }, expected: true },
    { name: "HTTP 429", error: { status: 429 }, expected: true },
    { name: "HTTP 500", error: { status: 500 }, expected: true },
    { name: "HTTP 503", error: { status: 503 }, expected: true },
    { name: "HTTP 400", error: { status: 400 }, expected: false },
    { name: "HTTP 401", error: { status: 401 }, expected: false },
    { name: "HTTP 403", error: { status: 403 }, expected: false }
];

for (const test of testCases) {
    const result = shouldRetry(test.error);
    const passed = result === test.expected;

    console.log(
        `${passed ? "PASS" : "FAIL"}: ${test.name} — retry: ${result}`
    );
}