import { z } from "zod";

export const PUBLIC_ROLES = ["Guru", "Staff", "Murid", "Orang Tua", "Masyarakat", "Alumni"] as const;
export const VOICE_CATEGORIES = ["Saran", "Kritik", "Aspirasi", "Masukan", "Harapan"] as const;
export const VOICE_STATUSES = ["menunggu", "diproses", "selesai", "ditolak", "disetujui"] as const;
export const STATUS_LABELS: Record<string, string> = { menunggu: "Belum ditindaklanjuti", diproses: "Sedang ditindaklanjuti", selesai: "Selesai ditindaklanjuti", ditolak: "Tidak dapat ditindaklanjuti", disetujui: "Disetujui" };
export const voiceSchema = z.object({
  nama: z.string().trim().max(100),
  anonim: z.boolean(),
  peran: z.enum(PUBLIC_ROLES),
  kategori: z.enum(VOICE_CATEGORIES),
  judul: z.string().trim().min(3, "Judul minimal 3 karakter").max(200),
  isi: z.string().trim().min(10, "Isi minimal 10 karakter").max(5000),
  website: z.string().max(0, "Pengiriman tidak valid").default(""),
}).refine((v) => v.anonim || v.nama.length > 0, { message: "Isi nama atau pilih anonim", path: ["nama"] });
export const tokenSchema = z.object({ token: z.string().trim().toUpperCase().regex(/^(?:[A-Z0-9]{6}|[A-F0-9]{32})$/, "Token harus terdiri dari 6 karakter").transform((value) => value.length === 32 ? value.toLowerCase() : value) });
export const moderationSchema = z.object({ id: z.string().uuid(), status: z.enum(VOICE_STATUSES), tanggapan: z.string().trim().max(5000), published: z.boolean() });