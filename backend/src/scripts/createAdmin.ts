// Creates the platform admin account (the person who manages companies).
//
// Usage:
//   npm run create-admin -- admin@buildtrack.com "Your Name"
//
// A random password is printed once. Log in with it, then keep it somewhere safe.
import "dotenv/config";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { pool } from "../config/db";
import { createUser, findUserByEmail } from "../repositories/user.repository";

async function main() {
    const email = (process.argv[2] ?? "").trim().toLowerCase();
    const name = (process.argv[3] ?? "Platform Admin").trim();

    if (!email.includes("@")) {
        console.error('Usage: npm run create-admin -- admin@example.com "Your Name"');
        process.exit(1);
    }
    if (await findUserByEmail(email)) {
        console.error(`An account with ${email} already exists.`);
        process.exit(1);
    }

    const password = crypto.randomBytes(9).toString("base64url");   // 12 random characters
    await createUser({
        name,
        email,
        passwordHash: await bcrypt.hash(password, 10),
        role: "ADMIN",
        companyId: null,
    });

    console.log("Platform admin created.");
    console.log(`  Email:    ${email}`);
    console.log(`  Password: ${password}`);
}

main()
    .catch((err) => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
