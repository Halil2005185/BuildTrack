export type UserRole = "ADMIN" | "ENGINEER" | "OWNER" | "EMPLOYEE";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  manager_id: string | null; // for employees: the engineer who added them
  created_at: Date;
}

export interface UserWithPassword extends User {
  password_hash: string;
}