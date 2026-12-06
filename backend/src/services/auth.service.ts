import bcrypt from "bcrypt";
import { AppError } from "../utils/AppError";
import { signToken } from "../utils/jwt";
import { findUserByEmail, findUserById } from "../repositories/user.repository";
import { LoginInput } from "../validators/auth.validator";

// There is no public sign-up: accounts are created by the platform admin or a company admin.

export async function login(data: LoginInput) {
    const user = await findUserByEmail(data.email);
    const passwordOk = user ? await bcrypt.compare(data.password, user.password_hash) : false;

    if (!user || !passwordOk) {
        throw new AppError("Wrong email or password", 401);
    }
    if (!user.is_active) {
        throw new AppError("Your account has been stopped. Contact your company admin.", 403);
    }
    if (user.company_is_active === false) {
        throw new AppError("Your company's access has been stopped.", 403);
    }

    const token = signToken({ userId: user.id, role: user.role, companyId: user.company_id });
    const { password_hash, company_is_active, ...safeUser } = user;
    return { user: safeUser, token };
}

export async function getMe(userId: string) {
    const user = await findUserById(userId);
    if (!user) {
        throw new AppError("User not found", 404);
    }
    return user;
}
