import { query } from "../config/db";
import { User, UserRole, UserWithPassword } from "../types/user.types";

const PUBLIC_COLUMNS = "id, name, email, role, manager_id, created_at";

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

// ----- Employees -----

// The employees added by this engineer, newest first.
export async function findEmployees(managerId: string): Promise<User[]> {
    const { rows } = await query<User>(
        `SELECT ${PUBLIC_COLUMNS} FROM users
        WHERE manager_id = $1 AND role = 'EMPLOYEE'
        ORDER BY created_at DESC`,
        [managerId]
    );
    return rows;
}

export async function createEmployee(data: {
    name: string;
    email: string;
    passwordHash: string;
    managerId: string;
}): Promise<User> {
    const { rows } = await query<User>(
        `INSERT INTO users (name, email, password_hash, role, manager_id)
        VALUES ($1, $2, $3, 'EMPLOYEE', $4)
        RETURNING ${PUBLIC_COLUMNS}`,
        [data.name, data.email, data.passwordHash, data.managerId]
    );
    return rows[0];
}

// Only changes the password if this employee belongs to this engineer.
export async function updateEmployeePassword(employeeId: string, managerId: string, passwordHash: string): Promise<boolean> {
    const { rowCount } = await query(
        `UPDATE users SET password_hash = $1
        WHERE id = $2 AND manager_id = $3 AND role = 'EMPLOYEE'`,
        [passwordHash, employeeId, managerId]
    );
    return (rowCount ?? 0) > 0;
}

// Only deletes the employee if they belong to this engineer.
// Their ticked floors, costs and reports stay; they just show no author.
export async function deleteEmployee(employeeId: string, managerId: string): Promise<boolean> {
    const { rowCount } = await query(
        `DELETE FROM users WHERE id = $1 AND manager_id = $2 AND role = 'EMPLOYEE'`,
        [employeeId, managerId]
    );
    return (rowCount ?? 0) > 0;
}
