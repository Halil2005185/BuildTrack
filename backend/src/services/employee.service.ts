import bcrypt from "bcrypt";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import * as userRepo from "../repositories/user.repository";
import { CreateEmployeeInput } from "../validators/employee.validator";

const SALT_ROUNDS = 10;

export async function listEmployees(user: TokenPayload) {
    return userRepo.findEmployees(user.userId);
}

// The engineer creates the account and gives the email and password to the employee.
export async function addEmployee(user: TokenPayload, data: CreateEmployeeInput) {
    const existing = await userRepo.findUserByEmail(data.email);
    if (existing) {
        throw new AppError("This email is already used by another account", 409);
    }

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
    return userRepo.createEmployee({
        name: data.name,
        email: data.email,
        passwordHash,
        managerId: user.userId,
    });
}

export async function resetPassword(user: TokenPayload, employeeId: string, password: string) {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const updated = await userRepo.updateEmployeePassword(employeeId, user.userId, passwordHash);
    if (!updated) throw new AppError("Employee not found", 404);
}

export async function removeEmployee(user: TokenPayload, employeeId: string) {
    const deleted = await userRepo.deleteEmployee(employeeId, user.userId);
    if (!deleted) throw new AppError("Employee not found", 404);
}
