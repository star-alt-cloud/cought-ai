import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export const registerSchema = z.object({
  nama: z
    .string()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(100, "Nama terlalu panjang."),
  email: z.string().email("Format email tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter."),
  usia: z.coerce
    .number()
    .int("Usia harus berupa bilangan bulat.")
    .min(0, "Usia minimal 0 tahun.")
    .max(120, "Usia maksimal 120 tahun."),
  jenis_kelamin: z.enum(["LAKI_LAKI", "PEREMPUAN"], {
    required_error: "Pilih jenis kelamin.",
  }),
});

export const screeningStepOneSchema = z.object({
  batuk_dahak: z.boolean().default(false),
  demam: z.boolean().default(false),
  keringat_malam: z.boolean().default(false),
  bb_turun: z.boolean().default(false),
  kontak_tbc: z.boolean().default(false),
  merokok: z.boolean().default(false),
  riwayat_tbc: z.boolean().default(false),
  faktor_lingkungan: z.string().max(255, "Maksimal 255 karakter.").optional().default(""),
});

export const profileUpdateSchema = z.object({
  nama: z.string().min(2, "Nama minimal 2 karakter.").max(100),
  usia: z.coerce.number().int().min(0).max(120),
  jenis_kelamin: z.enum(["LAKI_LAKI", "PEREMPUAN"]),
});

export const passwordChangeSchema = z
  .object({
    current_password: z.string().min(1, "Kata sandi saat ini wajib diisi."),
    new_password: z.string().min(8, "Kata sandi baru minimal 8 karakter."),
    confirm_password: z.string().min(8, "Konfirmasi kata sandi wajib diisi."),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirm_password"],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ScreeningStepOneValues = z.infer<typeof screeningStepOneSchema>;
export type ProfileUpdateValues = z.infer<typeof profileUpdateSchema>;
export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>;
