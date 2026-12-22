"use client";

import { create } from "zustand";
import type { ScreeningStepOneValues } from "@/lib/validators/screening.schema";

interface ScreeningStore extends ScreeningStepOneValues {
  stepOneCompleted: boolean;
  setField: <K extends keyof ScreeningStepOneValues>(
    key: K,
    value: ScreeningStepOneValues[K]
  ) => void;
  toggleBoolean: (
    key:
      | "batuk_dahak"
      | "demam"
      | "keringat_malam"
      | "bb_turun"
      | "kontak_tbc"
      | "merokok"
      | "riwayat_tbc"
  ) => void;
  setStepOne: (values: ScreeningStepOneValues) => void;
  reset: () => void;
}

const initialState: ScreeningStepOneValues & { stepOneCompleted: boolean } = {
  batuk_dahak: false,
  demam: false,
  keringat_malam: false,
  bb_turun: false,
  kontak_tbc: false,
  merokok: false,
  riwayat_tbc: false,
  faktor_lingkungan: "",
  stepOneCompleted: false,
};

export const useScreeningStore = create<ScreeningStore>((set) => ({
  ...initialState,
  setField: (key, value) => set({ [key]: value } as Partial<ScreeningStore>),
  toggleBoolean: (key) => set((state) => ({ [key]: !state[key] } as Partial<ScreeningStore>)),
  setStepOne: (values) => set({ ...values, stepOneCompleted: true }),
  reset: () => set(initialState),
}));
