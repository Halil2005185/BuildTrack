import { UserRole } from "../types/user.types";

// Who can do what (inside their own company):

// Create, edit and delete projects, stages and the estimation.
export const MANAGERS: UserRole[] = ["COMPANY_ADMIN", "ENGINEER"];

// Record site work: tick floors and add costs.
export const WORKERS: UserRole[] = ["COMPANY_ADMIN", "ENGINEER", "EMPLOYEE"];

// Write reports. An owner only sees (and reports on) their own projects; employees can only read reports.
export const REPORT_WRITERS: UserRole[] = ["COMPANY_ADMIN", "ENGINEER", "OWNER"];

// Roles a company admin can give to accounts in their company.
// (Only the platform admin, role ADMIN, has no company and manages companies.)
export const COMPANY_ROLES = ["COMPANY_ADMIN", "ENGINEER", "EMPLOYEE", "OWNER"] as const;
