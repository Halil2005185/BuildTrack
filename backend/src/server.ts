import "./config/db"
import app from "./app";
import { pool, testConnection } from "./config/db";

const PORT = process.env.PORT || 5000;
async function start() {
    try {
        await testConnection();
        app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
    } catch (err) {
        console.error("Could not connect to the database:", (err as Error).message);
        process.exit(1);
    }
}

process.on("SIGINT", async () => {
    await pool.end();
    console.log("Database pool closed");
    process.exit(0);
});

start();