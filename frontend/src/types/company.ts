import type { AiAccounting } from "./ai";

export interface Company {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  account_count: number;
  project_count: number;
  ai: AiAccounting;
}

export interface CreateCompanyInput {
  name: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export interface UpdateCompanyInput {
  name?: string;
  isActive?: boolean;
}
