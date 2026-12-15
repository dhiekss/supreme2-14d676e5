import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { voiceSchema, tokenSchema, moderationSchema } from "./suara-publik-schema";

function publicClient(url: string | undefined, key: string | undefined) {
  if (!url || !key) throw new Error("Layanan Suara Publik belum tersedia");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}
export const submitVoice = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => voiceSchema.parse(input))
  .handler(async ({ data }) => {
    const db = publicClient(process.env['SUPABASE_URL'], process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['SUPABASE_ANON_KEY']);
    const { data: token, error } = await db.rpc("submit_public_voice", { p_name: data.nama, p_anonymous: data.anonim, p_role: data.peran, p_category: data.kategori, p_title: data.judul, p_body: data.isi });
    if (error) throw new Error(error.message.includes("baru saja") ? "Kiriman yang sama baru saja diterima. Tunggu sebentar sebelum mengirim kembali." : "Suara publik belum dapat dikirim. Silakan coba kembali.");
    return { token };
  });

const publicVoiceRow = z.object({
  judul: z.string().nullable(), isi: z.string().nullable(), kategori: z.string().nullable(),
  status: z.string().nullable(), tanggapan_admin: z.string().nullable(), created_at: z.string().nullable(),
});
export const checkVoice = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => tokenSchema.parse(input))
  .handler(async ({ data }) => {
    const db = publicClient(process.env['SUPABASE_URL'], process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['SUPABASE_ANON_KEY']);
    const { data: row, error } = await db.rpc("check_public_voice", { p_token: data.token });
    if (error) throw new Error("Status belum dapat diperiksa. Silakan coba kembali.");
    return row ? publicVoiceRow.parse(row) : null;
  });
const pageSchema = z.object({ page: z.number().int().min(0).max(100000) });
export const publishedVoices = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => pageSchema.parse(input))
  .handler(async ({ data }) => {
    const db = publicClient(process.env['SUPABASE_URL'], process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['SUPABASE_ANON_KEY']);
    const { data: result, error } = await db.rpc("list_published_voices", { p_page: data.page });
    if (error) throw new Error("Aspirasi publik belum dapat dimuat.");
    return z.object({ rows: z.array(publicVoiceRow.extend({ id: z.string(), peran_pengirim: z.string().nullable() })), count: z.number() }).parse(result);
  });

async function assertAdmin(context: { supabase: ReturnType<typeof createClient<Database>>; userId: string }) {
  const { data, error } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
  if (error || !data) throw new Error("Hanya admin yang dapat mengelola Suara Publik");
}
export const adminVoices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => pageSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: rows, error, count } = await context.supabase.from("suara_publik")
      .select("id,nama_pengirim,is_anonymous,peran_pengirim,kategori,judul,isi,status,tanggapan_admin,is_published,created_at", { count: "exact" })
      .order("created_at", { ascending: false }).order("id").range(data.page * 20, data.page * 20 + 19);
    if (error) throw new Error("Kiriman belum dapat dimuat");
    return { rows: rows ?? [], count: count ?? 0 };
  });
export const moderateVoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => moderationSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: row, error } = await context.supabase.from("suara_publik").update({ status: data.status, tanggapan_admin: data.tanggapan || null, is_published: data.published, moderated_by: context.userId, moderated_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", data.id).select("id").maybeSingle();
    if (error || !row) throw new Error("Perubahan belum dapat disimpan");
    return { ok: true };
  });export const deleteVoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: row, error } = await context.supabase.from("suara_publik").delete().eq("id", data.id).select("id").maybeSingle();
    if (error || !row) throw new Error("Suara publik belum dapat dihapus");
    return { ok: true };
  });
