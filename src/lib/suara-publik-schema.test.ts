import { test } from "node:test";
import { strict as assert } from "node:assert";
import { voiceSchema, tokenSchema, moderationSchema, PUBLIC_ROLES, VOICE_CATEGORIES } from "./suara-publik-schema";

const valid = { nama: "", anonim: true, peran: "Murid", kategori: "Saran", judul: "Saran fasilitas", isi: "Perbaikan fasilitas belajar murid", website: "" };
test("kiriman anonim tidak memerlukan nama atau akun", () => { assert.equal(voiceSchema.parse(valid).anonim, true); });
test("kiriman bernama wajib mengisi nama", () => { assert.equal(voiceSchema.safeParse({ ...valid, anonim: false }).success, false); assert.equal(voiceSchema.parse({ ...valid, anonim: false, nama: "Budi" }).nama, "Budi"); });
test("keenam kategori peran yang diminta diterima", () => { assert.deepEqual(PUBLIC_ROLES, ["Guru", "Staff", "Murid", "Orang Tua", "Masyarakat", "Alumni"]); for (const peran of PUBLIC_ROLES) assert.equal(voiceSchema.safeParse({ ...valid, peran }).success, true); assert.equal(voiceSchema.safeParse({ ...valid, peran: "Admin" }).success, false); });
test("kelima kategori suara publik yang diminta diterima", () => { assert.deepEqual(VOICE_CATEGORIES, ["Saran", "Kritik", "Aspirasi", "Masukan", "Harapan"]); for (const kategori of VOICE_CATEGORIES) assert.equal(voiceSchema.safeParse({ ...valid, kategori }).success, true); assert.equal(voiceSchema.safeParse({ ...valid, kategori: "Lainnya" }).success, false); });
test("judul dan isi wajib diisi", () => { assert.equal(voiceSchema.safeParse({ ...valid, judul: "" }).success, false); assert.equal(voiceSchema.safeParse({ ...valid, isi: "" }).success, false); });
test("kode baru terdiri dari tepat 6 karakter huruf atau angka", () => {
  assert.equal(tokenSchema.parse({ token: " ab2x9z " }).token, "AB2X9Z");
  for (const token of ["123", "ABCDE", "ABCDEFG", "AB-123", "ABC 12"]) assert.equal(tokenSchema.safeParse({ token }).success, false);
});
test("token lama tetap dapat diperiksa", () => { assert.equal(tokenSchema.parse({ token: "A".repeat(32) }).token, "a".repeat(32)); });
test("moderasi membatasi nilai status dan publikasi", () => { const data = { id: "11111111-1111-4111-8111-111111111111", status: "diproses", tanggapan: "Sedang diperiksa", published: false }; assert.equal(moderationSchema.safeParse(data).success, true); assert.equal(moderationSchema.safeParse({ ...data, status: "bebas" }).success, false); assert.equal(moderationSchema.safeParse({ ...data, published: "true" }).success, false); });