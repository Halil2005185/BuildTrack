import "dotenv/config";

// Must run before the database is opened. Every test file gets its own empty database, never the real one:
// only the server, user and password are taken from .env.
process.env.PGDATABASE = `buildtrack_test_${process.pid}`;
process.env.JWT_SECRET ||= "only-for-tests";
