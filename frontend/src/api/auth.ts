import { api } from "./client";
import type {  User, UserRole } from "../store/authStore";
import { useAuthStore } from "../store/authStore";
import { queryClient } from "../app/queryClient";

// ---------- شكل البيانات ----------
export interface LoginInput {
    email: string;
    password: string;
}

export interface RegisterInput {
    name: string;
    email: string;
    password: string;
    role: Exclude<UserRole, "ADMIN" | "EMPLOYEE">;   
}

interface AuthResponse {
    user: User;
    token: string;
}


// POST /auth/login
export async function login(data: LoginInput): Promise<User> {
    const res = await api.post<AuthResponse>("/auth/login", data);
    queryClient.clear();   // never show cached data of a previous user
    useAuthStore.getState().setAuth(res.data.user, res.data.token);
    queryClient.setQueryData(["auth", "me", res.data.token], res.data.user);   // already verified, skip /auth/me
    return res.data.user;
}

// POST /auth/register
export async function register(data: RegisterInput): Promise<User> {
    const res = await api.post<AuthResponse>("/auth/register", data);
    queryClient.clear();
    useAuthStore.getState().setAuth(res.data.user, res.data.token);
    queryClient.setQueryData(["auth", "me", res.data.token], res.data.user);   // already verified, skip /auth/me
    return res.data.user;
}

// GET /auth/me: 
export async function fetchMe(): Promise<User> {
    const res = await api.get<{ user: User }>("/auth/me");
    useAuthStore.getState().setUser(res.data.user);
    return res.data.user;
}

export function logout() {
    useAuthStore.getState().logout();
    queryClient.clear();
    window.location.href = "/login";
}