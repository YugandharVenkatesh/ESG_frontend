import { create } from "zustand";
import { persist } from 'zustand/middleware'

interface UserStore {
    user: any | null;
    update: (user: any | null) => void;
    logout: () => void;
    getToken: () => string | undefined;
    setActiveDocument: (document: string | null) => void;
    getActiveDocument: () => string | null;
}

export const useUserStore = create<UserStore>()(
    persist(
        (set, get) => ({
            user: null,
            update: (user: any | null) => set(() => ({ user })),
            logout: () => set({ user: null }),
            getToken: () => get().user?.token,
            setActiveDocument: (document: string | null) => set(state => ({
                user: {
                    ...state.user,
                    activeDocument: document
                }
            })),
            getActiveDocument: () => get().user?.activeDocument || null,
        }),
        {
            name: "user-storage", // Unique name for localStorage key
        }
    )
);

interface EMailStore {
    email: string
    setEmail: (email: string) => void
}

export const useEmailStore = create<EMailStore>()(
    persist(
        (set) => ({
            email: '',
            setEmail: (email) => set({ email }),
        }),
        {
            name: "email-storage", // 🗝️ Key for localStorage
        }
    )
)