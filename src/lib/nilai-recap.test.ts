import { test } from "node:test";
import assert from "node:assert/strict";
import { finalGrade } from "./nilai-recap";

test("nilai akhir menggunakan bobot komponen dan hanya nilai murid terpilih", () => {
  assert.deepEqual(finalGrade("murid-1", [{ id: "tp", bobot: 60 }, { id: "ft", bobot: 40 }], {
    "murid-1:tp": "80", "murid-1:ft": "90", "murid-2:tp": "20",
  }), { score: 84, predicate: "B" });
});

test("nilai kosong tetap kosong, bukan nilai nol; nilai nol tetap dihitung", () => {
  const objectives = [{ id: "tp", bobot: 100 }];
  assert.deepEqual(finalGrade("murid", objectives, {}), { score: null, predicate: "" });
  assert.deepEqual(finalGrade("murid", objectives, { "murid:tp": "0" }), { score: 0, predicate: "D" });
});

test("rekap mempertahankan normalisasi bobot dan komponen yang belum diisi", () => {
  assert.deepEqual(finalGrade("murid", [{ id: "tp", bobot: 30 }, { id: "ft", bobot: 20 }], {
    "murid:tp": "100", "murid:ft": "",
  }), { score: 60, predicate: "D" });
});