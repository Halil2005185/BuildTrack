import bcrypt from "bcrypt";
import { AppError } from "../utils/AppError";
import * as companyRepo from "../repositories/company.repository";
import { findUserByEmail } from "../repositories/user.repository";
import { CreateCompanyInput, UpdateCompanyInput } from "../validators/company.validator";

// Companies are managed only by the platform admin.

const SALT_ROUNDS = 10;

export async function listCompanies() {
    return companyRepo.findCompanies();
}

export async function getCompany(id: string) {
    const company = await companyRepo.findCompany(id);
    if (!company) throw new AppError("Company not found", 404);
    return company;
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
