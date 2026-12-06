import bcrypt from "bcrypt";
import { AppError } from "../utils/AppError";
import { signToken } from "../utils/jwt";
import { createUser, findUserByEmail, findUserById } from "../repositories/user.repository";
import { RegisterInput, LoginInput } from "../validators/auth.validator";

const SALT_ROUNDS = 10;

export async function register(data: RegisterInput) {
    const existing = await findUserByEmail(data.email);
    if (existing) {
        throw new AppError("Email is already registered", 409);
    }

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

    const user = await createUser({
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role,
    });

    const token = signToken({ userId: user.id, role: user.role, managerId: user.manager_id });

    return { user, token };
}

export async function login(data: LoginInput) {
    const user = await findUserByEmail(data.email);

    const passwordOk = user ? await bcrypt.compare(data.password, user.password_hash) : false;

    if (!user || !passwordOk) {
        throw new AppError("Wrong email or password", 401);
    }

    const token = signToken({ userId: user.id, role: user.role, managerId: user.manager_id });

    const { password_hash, ...safeUser } = user;

    return { user: safeUser, token };
}

export async function getMe(userId: string) {
    const user = await findUserById(userId);
    if (!user) {
        throw new AppError("User not found", 404);
    }
    return user;
}