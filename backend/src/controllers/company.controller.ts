import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as companyService from "../services/company.service";
import { companiesQuery } from "../validators/page.validator";
import { aiPackageSchema, companyIdParam, createCompanySchema, updateCompanySchema } from "../validators/company.validator";

// GET /api/admin/companies?page=&size=&search=&status=
export const list = asyncHandler(async (req: Request, res: Response) => {
    res.json(await companyService.listCompanies(companiesQuery.parse(req.query)));
});

// GET /api/admin/companies/:companyId
export const getOne = asyncHandler(async (req: Request, res: Response) => {
    const { companyId } = companyIdParam.parse(req.params);
    res.json({ company: await companyService.getCompany(companyId) });
});

// POST /api/admin/companies  { name, adminName, adminEmail, adminPassword }
export const create = asyncHandler(async (req: Request, res: Response) => {
    const data = createCompanySchema.parse(req.body);
    res.status(201).json({ company: await companyService.createCompany(data) });
});

// PATCH /api/admin/companies/:companyId  { name?, isActive? }
export const update = asyncHandler(async (req: Request, res: Response) => {
    const { companyId } = companyIdParam.parse(req.params);
    const data = updateCompanySchema.parse(req.body);
    res.json({ company: await companyService.updateCompany(companyId, data) });
});

// DELETE /api/admin/companies/:companyId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { companyId } = companyIdParam.parse(req.params);
    await companyService.deleteCompany(companyId);
    res.status(204).end();
});

// GET /api/admin/companies/:companyId/ai-packages: the payment history
export const listAiPackages = asyncHandler(async (req: Request, res: Response) => {
    const { companyId } = companyIdParam.parse(req.params);
    res.json({ packages: await companyService.listAiPackages(companyId) });
});

// POST /api/admin/companies/:companyId/ai-packages  { messages, price }
export const addAiPackage = asyncHandler(async (req: Request, res: Response) => {
    const { companyId } = companyIdParam.parse(req.params);
    const data = aiPackageSchema.parse(req.body);
    res.status(201).json({ company: await companyService.addAiPackage(companyId, data, req.user!.userId) });
});
