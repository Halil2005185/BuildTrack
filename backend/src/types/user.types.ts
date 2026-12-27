// ADMIN = platform admin (manages companies, has no company).
// Everyone else belongs to one company.
export type UserRole = "ADMIN" | "COMPANY_ADMIN" | "ENGINEER" | "EMPLOYEE" | "OWNER";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  company_id: string | null;
  company_name: string | null;
  company_currency: string | null;
  is_active: boolean;
  created_at: Date;
}

export interface UserWithPassword extends User {
  password_hash: string;
  company_is_active: boolean | null;
}
