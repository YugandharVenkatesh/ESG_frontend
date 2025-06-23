import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface PartnerState {
    activeDocument: string | null;
    setActiveDocument: (code: string | null) => void;
}

export const useFileStateStore = create<PartnerState>()(
    persist(
        (set) => ({
            activeDocument: 'Select Document',


            setActiveDocument: (code) => set({ activeDocument: code }),

        }),
        {
            name: 'partner-storage', // unique name for localStorage key
        }
    )
);