import { api } from "./client";
import type { Dashboard } from "../types/dashboard";

export async function getDashboard(): Promise<Dashboard> {
    const res = await api.get<Dashboard>("/dashboard");
    return res.data;
}