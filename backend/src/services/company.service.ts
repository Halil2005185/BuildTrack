import bcrypt from "bcrypt";
import { AppError } from "../utils/AppError";
import * as aiRepo from "../repositories/ai.repository";
import * as companyRepo from "../repositories/company.repository";
import { findUserByEmail } from "../repositories/user.repository";
import { AiPackageInput, CreateCompanyInput, UpdateCompanyInput } from "../validators/company.validator";

// Companies are managed only by the platform admin.

const SALT_ROUNDS = 10;

export async function listCompanies() {
    const [companies, balances] = await Promise.all([companyRepo.findCompanies(), aiRepo.findBalances()]);
    return companies.map((company) => ({ ...company, ai: balances.get(company.id)! }));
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
