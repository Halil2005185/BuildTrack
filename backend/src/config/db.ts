import pg from "pg";
import "dotenv/config"

const { Pool } = pg;

const pool = await new Pool({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT),
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
})

try {
    await pool.query("SELECT 1")
    console.log("✅ PostgreSQL connected");
} catch (error) {
    console.log(`error with db file : ${error}`)
    process.exit(1)
}