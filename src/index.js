import express from "express";
import extractRouter from "./routes/extract.js";

const app = express();
const PORT = 3000;

app.use(express.json());

app.use("/extract", extractRouter);

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});