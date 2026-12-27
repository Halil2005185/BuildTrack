import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as planService from "../services/plan.service";
import { planParams, uploadPlanQuery } from "../validators/plan.validator";
import { projectIdParam } from "../validators/stage.validator";

// GET /projects/:projectId/plans
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json({ plans: await planService.listPlans(req.user!, projectId) });
});

// POST /projects/:projectId/plans?name=Ground floor: the body is the PDF file itself
export const upload = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const { name } = uploadPlanQuery.parse(req.query);
    res.status(201).json({ plan: await planService.uploadPlan(req.user!, projectId, name, req) });
});

// DELETE /projects/:projectId/plans/:planId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, planId } = planParams.parse(req.params);
    await planService.deletePlan(req.user!, projectId, planId);
    res.status(204).end();
});

// POST /projects/:projectId/plans/:planId/key: a link to the file that works for a few minutes
export const createKey = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, planId } = planParams.parse(req.params);
    res.json({ key: await planService.createPlanKey(req.user!, projectId, planId) });
});

// GET /plans/:key: the PDF, shown by the browser. No login: the key is the permission.
export const open = asyncHandler(async (req: Request, res: Response) => {
    const { name, data } = await planService.openPlan(String(req.params.key));
    res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="plan.pdf"; filename*=UTF-8''${encodeURIComponent(`${name}.pdf`).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
    });
    res.send(data);
});
