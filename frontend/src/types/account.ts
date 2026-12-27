import { t } from '../i18n';
import type { UserRole } from "../store/authStore";

// Roles inside a company (the platform admin role is not one of them).
export type CompanyRole = Exclude<UserRole, "ADMIN">;

export interface Account {
  id: string;
  name: string;
  email: string;
  role: CompanyRole;
  company_id: string;
  company_name: string;
  is_active: boolean;
  created_at: string;
  /** AI messages this person may send per month; 0 = no AI. */
  ai_monthly_messages: number;
  ai_used: number;            // this month
  /** The projects an employee is on; empty for the other roles. */
  project_ids: string[];
}

export interface CreateAccountInput {
  name: string;
  email: string;
  password: string;
  role: CompanyRole;
  aiMonthlyMessages: number;
  projectIds?: string[];      // for employees
}

export interface UpdateAccountInput {
  name?: string;
  role?: CompanyRole;
  isActive?: boolean;
  aiMonthlyMessages?: number;
  projectIds?: string[];
}

export const roleLabels: Record<CompanyRole, string> = {
  COMPANY_ADMIN: t('Company admin'),
  ENGINEER: t('Engineer'),
  EMPLOYEE: t('Employee'),
  OWNER: t('Owner (client)'),
};

export const roleDescriptions: Record<CompanyRole, string> = {
  COMPANY_ADMIN: t('Manages the company\'s accounts and all its projects.'),
  ENGINEER: t('Creates and manages all of the company\'s projects.'),
  EMPLOYEE: t('Site worker: records their attendance, reads the reports and opens the plans, only of the projects they are on.'),
  OWNER: t('Client: views the projects they own and can write reports on them.'),
};
