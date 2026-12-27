import { t, tServer } from '../i18n';
import axios, { AxiosError } from "axios";
import { useAuthStore } from "../store/authStore";

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
    const token = useAuthStore.getState().token;
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
        if (error.response?.status === 401 && !error.config?.url?.includes("/auth/login")) {
            useAuthStore.getState().logout();
            window.location.href = "/login";
        }
        return Promise.reject(error);
    }
);

interface ApiErrorBody {
    message?: string;
    errors?: { field: string; message: string }[];
}

export function getErrorMessage(error: unknown): string {
    if (axios.isAxiosError<ApiErrorBody>(error)) {
        if (!error.response) return t('Cannot reach the server. Is the backend running?');
        const data = error.response.data;
        if (data?.errors?.length) return data.errors.map((e) => tServer(e.message)).join(", ");
        if (data?.message) return tServer(data.message);
    }
    if (error instanceof Error && error.message) return error.message;
    return t('Something went wrong');
}