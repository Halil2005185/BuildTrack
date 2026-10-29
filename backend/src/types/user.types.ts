export type UserRole = "ADMIN" | "ENGINEER" | "OWNER";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: Date;
}

export interface UserWithPassword extends User {
  password_hash: string;
}