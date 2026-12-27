import "dotenv/config";

// Must run before the database is opened. Every test file gets its own empty database, never the real one:
// only the server, user and password are taken from .env.
process.env.PGDATABASE = `buildtrack_test_${process.pid}`;
process.env.JWT_SECRET ||= "only-for-tests";
process.env.AI_PROVIDER = "claude";
process.env.AI_API_KEY = "test-key";   // the tests answer instead of the AI, see ai.test.ts
process.env.TZ = "UTC";   // like a server on the internet: the sites of the tests are in Istanbul
delete process.env.AI_MODEL;
delete process.env.AI_INPUT_PRICE;
delete process.env.AI_OUTPUT_PRICE;
