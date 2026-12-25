import { UserRole } from "../types/user.types";

// Who can do what (inside their own company):

// Create, edit and delete projects, stages and the estimation; tick floors and add costs.
export const MANAGERS: UserRole[] = ["COMPANY_ADMIN", "ENGINEER"];

// Open the project itself: buildings, 3D model, stages, costs, estimation and alerts.
// Employees are site workers: they only read the reports and record their attendance.
export const PROJECT_VIEWERS: UserRole[] = ["COMPANY_ADMIN", "ENGINEER", "OWNER"];

// Write reports. An owner only sees (and reports on) their own projects.
export const REPORT_WRITERS: UserRole[] = ["COMPANY_ADMIN", "ENGINEER", "OWNER"];

// Roles a company admin can give to accounts in their company.
// (Only the platform admin, role ADMIN, has no company and manages companies.)
export const COMPANY_ROLES = ["COMPANY_ADMIN", "ENGINEER", "EMPLOYEE", "OWNER"] as const;
