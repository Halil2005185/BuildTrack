import { create } from "zustand";
import { persist } from "zustand/middleware";

// ADMIN = platform admin (manages companies). Everyone else belongs to one company.
export type UserRole = "ADMIN" | "COMPANY_ADMIN" | "ENGINEER" | "EMPLOYEE" | "OWNER";

export interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    company_id: string | null;
    company_name: string | null;
    /** "TRY": all amounts of the company are in it. */
    company_currency: string | null;
    is_active: boolean;
    created_at: string;
}

interface AuthState {
    user: User | null;
    token: string | null;
    setAuth: (user: User, token: string) => void;
    setUser: (user: User) => void;
    logout: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            user: null,
            token: null,
            setAuth: (user, token) => set({ user, token }),
            setUser: (user) => set({ user }),
            logout: () => set({ user: null, token: null }),
        }),
        { name: "buildtrack-auth" }   // يُحفظ في localStorage بهذا الاسم
    )
);