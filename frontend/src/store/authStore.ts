import { create } from "zustand";
import { persist } from "zustand/middleware";

export type UserRole = "ADMIN" | "ENGINEER" | "OWNER" | "EMPLOYEE";

export interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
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