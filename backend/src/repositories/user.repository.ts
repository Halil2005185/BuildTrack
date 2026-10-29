import { query } from "../config/db";
import { User, UserRole, UserWithPassword } from "../types/user.types";

const PUBLIC_COLUMNS = "id, name, email, role, created_at";

export async function findUserByEmail(email: string): Promise<UserWithPassword | null> {
    const { rows } = await query<UserWithPassword>(
        `SELECT ${PUBLIC_COLUMNS}, password_hash FROM users WHERE email = $1`,
        [email]
    );
    return rows[0] ?? null;
}

export async function findUserById(id: string): Promise<User | null> {
    const { rows } = await query<User>(
        `SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`,
        [id]
    );
    return rows[0] ?? null;
}

export async function createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
}): Promise<User> {
    const { rows } = await query<User>(
        `INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, $4)
        RETURNING ${PUBLIC_COLUMNS}`,
        [data.name, data.email, data.passwordHash, data.role]
    );
    return rows[0];
}