import bcrypt from "bcrypt";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import * as aiRepo from "../repositories/ai.repository";
import * as projectEmployeeRepo from "../repositories/projectEmployee.repository";
import * as userRepo from "../repositories/user.repository";
import { AccountsQuery } from "../validators/page.validator";
import { CreateAccountInput, UpdateAccountInput } from "../validators/account.validator";

// Accounts of one company. Used by the company admin (their own company)
// and by the platform admin (any company).

const SALT_ROUNDS = 10;

async function getAccountOrFail(companyId: string, accountId: string) {
    const account = await userRepo.findCompanyAccount(companyId, accountId);
    if (!account) throw new AppError("Account not found", 404);
    return account;
}

// A company must always keep at least one active company admin.
async function checkNotLastAdmin(companyId: string, accountId: string) {
    const account = await getAccountOrFail(companyId, accountId);
    if (account.role !== "COMPANY_ADMIN" || !account.is_active) return;
    const admins = await userRepo.countActiveCompanyAdmins(companyId);
    if (admins <= 1) {
        throw new AppError("The company needs at least one active company admin. Add another admin first.", 400);
    }
}

export async function listAccounts(companyId: string, query: AccountsQuery) {
    const { accounts, total } = await userRepo.findCompanyAccounts(companyId, query);
    const ids = accounts.map((account) => account.id);
    const [limits, projects] = await Promise.all([aiRepo.findPersonLimits(ids), projectEmployeeRepo.findProjectsOfEmployees(ids)]);
    const limitOf = new Map(limits.map(({ id, ...limit }) => [id, limit]));
    return { total, accounts: accounts.map((account) => ({ ...account, ...limitOf.get(account.id), project_ids: projects.get(account.id) ?? [] })) };
}

export async function createAccount(companyId: string, data: CreateAccountInput) {
    if (await userRepo.findUserByEmail(data.email)) {
        throw new AppError("This email is already used by another account", 409);
    }
    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
    const account = await userRepo.createUser({
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role,
        companyId,
    });
    if (data.aiMonthlyMessages !== undefined) await aiRepo.setPersonLimit(account.id, data.aiMonthlyMessages);
    if (data.projectIds) await projectEmployeeRepo.setProjectsOfEmployee(account.id, data.projectIds);
    return account;
}

export async function updateAccount(actor: TokenPayload, companyId: string, accountId: string, data: UpdateAccountInput) {
    const account = await getAccountOrFail(companyId, accountId);

    const changesAccess = (data.role !== undefined && data.role !== account.role) || data.isActive === false;
    if (changesAccess && accountId === actor.userId) {
        throw new AppError("You can't change your own role or stop your own account", 400);
    }
    if (changesAccess) await checkNotLastAdmin(companyId, accountId);

    await userRepo.updateAccount(accountId, {
        name: data.name ?? account.name,
        role: data.role ?? account.role,
        isActive: data.isActive ?? account.is_active,
    });
    if (data.aiMonthlyMessages !== undefined) await aiRepo.setPersonLimit(accountId, data.aiMonthlyMessages);
    // Only employees are on projects: another role takes them off.
    const projectIds = (data.role ?? account.role) === "EMPLOYEE" ? data.projectIds : [];
    if (projectIds) await projectEmployeeRepo.setProjectsOfEmployee(accountId, projectIds);
    return getAccountOrFail(companyId, accountId);
}

export async function resetPassword(companyId: string, accountId: string, password: string) {
    await getAccountOrFail(companyId, accountId);
    await userRepo.updatePassword(accountId, await bcrypt.hash(password, SALT_ROUNDS));
}

export async function deleteAccount(actor: TokenPayload, companyId: string, accountId: string) {
    if (accountId === actor.userId) throw new AppError("You can't delete your own account", 400);
    await checkNotLastAdmin(companyId, accountId);
    await userRepo.deleteUser(accountId);
}

/** The person's count starts again from 0. The package of the company gets no messages back. */
export async function resetAiUsage(companyId: string, accountId: string) {
    await getAccountOrFail(companyId, accountId);
    await aiRepo.resetPersonUsage(accountId);
}

/** What the company admin sees of the AI package: only the messages, not what they cost the platform. */
export async function getAiBalance(companyId: string) {
    const { bought, used, left, low } = (await aiRepo.findBalances(companyId)).get(companyId)!;
    return { bought, used, left, low };
}
