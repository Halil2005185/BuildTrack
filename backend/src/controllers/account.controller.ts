import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as accountService from "../services/account.service";
import { getCompany } from "../services/company.service";
import { accountsQuery } from "../validators/page.validator";
import { companyIdParam } from "../validators/company.validator";
import {
    accountIdParam, createAccountSchema, resetPasswordSchema, updateAccountSchema,
} from "../validators/account.validator";

// Which company's accounts?
//   /api/team/...                                   -> the company admin's own company
//   /api/admin/companies/:companyId/accounts/...    -> the company the platform admin opened
async function companyOf(req: Request): Promise<string> {
    if (req.params.companyId !== undefined) {
        const { companyId } = companyIdParam.parse(req.params);
        await getCompany(companyId);   // 404 if it doesn't exist
        return companyId;
    }
    return req.user!.companyId!;
}

// GET /?page=&size=&search=&role=&status=&project=
export const list = asyncHandler(async (req: Request, res: Response) => {
    const query = accountsQuery.parse(req.query);
    res.json(await accountService.listAccounts(await companyOf(req), query));
});

// POST /  { name, email, password, role }
export const create = asyncHandler(async (req: Request, res: Response) => {
    const data = createAccountSchema.parse(req.body);
    res.status(201).json({ account: await accountService.createAccount(await companyOf(req), data) });
});

// PATCH /:accountId  { name?, role?, isActive? }
export const update = asyncHandler(async (req: Request, res: Response) => {
    const { accountId } = accountIdParam.parse(req.params);
    const data = updateAccountSchema.parse(req.body);
    res.json({ account: await accountService.updateAccount(req.user!, await companyOf(req), accountId, data) });
});

// PATCH /:accountId/password  { password }
export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const { accountId } = accountIdParam.parse(req.params);
    const { password } = resetPasswordSchema.parse(req.body);
    await accountService.resetPassword(await companyOf(req), accountId, password);
    res.status(204).end();
});

// POST /:accountId/ai-reset
export const resetAiUsage = asyncHandler(async (req: Request, res: Response) => {
    const { accountId } = accountIdParam.parse(req.params);
    await accountService.resetAiUsage(await companyOf(req), accountId);
    res.status(204).end();
});

// DELETE /:accountId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { accountId } = accountIdParam.parse(req.params);
    await accountService.deleteAccount(req.user!, await companyOf(req), accountId);
    res.status(204).end();
});

// GET /team/ai: the AI messages left for the company
export const aiBalance = asyncHandler(async (req: Request, res: Response) => {
    res.json(await accountService.getAiBalance(await companyOf(req)));
});
