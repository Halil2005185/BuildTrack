import bcrypt from "bcrypt";
import { AppError } from "../utils/AppError";
import * as aiRepo from "../repositories/ai.repository";
import * as companyRepo from "../repositories/company.repository";
import { findUserByEmail } from "../repositories/user.repository";
import { CompaniesQuery } from "../validators/page.validator";
import { AiPackageInput, CreateCompanyInput, UpdateCompanyInput } from "../validators/company.validator";

// Companies are managed only by the platform admin.

const SALT_ROUNDS = 10;

/** One page, and the names of all companies with few AI messages left. */
export async function listCompanies({ status, ...page }: CompaniesQuery) {
    const balances = await aiRepo.findBalances();
    const lowIds = [...balances].filter(([, balance]) => balance.low).map(([id]) => id);
    const [{ companies, total }, low] = await Promise.all([
        companyRepo.findCompanies(page, status === "active" ? true : status === "stopped" ? false : null, status === "low" ? lowIds : null),
        companyRepo.findCompanyNames(lowIds),
    ]);
    return { companies: companies.map((company) => ({ ...company, ai: balances.get(company.id)! })), total, low };
}

export async function getCompany(id: string) {
    const company = await companyRepo.findCompany(id);
    if (!company) throw new AppError("Company not found", 404);
    return { ...company, ai: (await aiRepo.findBalances(id)).get(id)! };
}

// ----- AI packages: paid to the platform admin, who adds them here -----

export async function listAiPackages(companyId: string) {
    await getCompany(companyId);
    return aiRepo.findPackages(companyId);
}

export async function addAiPackage(companyId: string, { messages, price }: AiPackageInput, userId: string) {
    await getCompany(companyId);
    await aiRepo.addPackage(companyId, messages, price, userId);
    return getCompany(companyId);
}

export async function createCompany(data: CreateCompanyInput) {
    if (await findUserByEmail(data.adminEmail)) {
        throw new AppError("This email is already used by another account", 409);
    }
    const id = await companyRepo.createCompanyWithAdmin({
        name: data.name,
        adminName: data.adminName,
        adminEmail: data.adminEmail,
        adminPasswordHash: await bcrypt.hash(data.adminPassword, SALT_ROUNDS),
    });
    return getCompany(id);
}

export async function updateCompany(id: string, data: UpdateCompanyInput) {
    const company = await getCompany(id);
    await companyRepo.updateCompany(id, {
        name: data.name ?? company.name,
        isActive: data.isActive ?? company.is_active,
    });
    return getCompany(id);
}

export async function deleteCompany(id: string) {
    await getCompany(id);
    await companyRepo.deleteCompany(id);
}
