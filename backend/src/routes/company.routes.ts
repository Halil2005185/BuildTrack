import { Router } from "express";
import asyncHandler from "express-async-handler";
import { setCurrency } from "../repositories/company.repository";
import { currencySchema } from "../validators/company.validator";

// Settings of the company admin's own company
const router = Router();

// PATCH /company { currency }
router.patch("/", asyncHandler(async (req, res) => {
    const { currency } = currencySchema.parse(req.body);
    await setCurrency(req.user!.companyId!, currency);
    res.status(204).end();
}));

export default router;
