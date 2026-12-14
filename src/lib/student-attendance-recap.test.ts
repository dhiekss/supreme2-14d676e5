import { describe, it as test } from "node:test";
import { strict as assert } from "node:assert";
import { summarizeStudentAttendance, type AgendaForAttendanceRecap } from "./student-attendance-recap";

const agenda = (id: string, tanggal: string, overrides: Partial<AgendaForAttendanceRecap> = {}): AgendaForAttendanceRecap => ({
  id,
  tanggal,
  guru_id: "guru-1",
  guru_nama: "Guru Satu",
  guru_nip: "123",
  rombel_id: "rombel-1",
  rombel_name: "X OTO A",
  mapel_id: "mapel-1",
  mapel_nama: "Pemrograman",
  ...overrides,
});

const kehadiran = (agendaId: string, status: string, studentId = "murid-1") => ({
  kbm_agenda_id: agendaId,
  student_id: studentId,
  student_nama: studentId === "murid-1" ? "Alya" : "Bima",
  student_nis: studentId === "murid-1" ? "001" : "002",
  status,
});

describe("rekap kehadiran murid Agenda Guru", () => {
  test("status yang disalin ke jam 1–3 dihitung satu sesi, bukan tiga sesi", () => {
    const rows = summarizeStudentAttendance(
      [agenda("a", "2026-12-01"), agenda("b", "2026-12-01"), agenda("c", "2026-12-01")],
      [kehadiran("a", "hadir"), kehadiran("b", "hadir"), kehadiran("c", "hadir")],
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.sesi, 1);
    assert.equal(rows[0]?.hadir, 1);
    assert.equal(rows[0]?.persenHadir, 100);
  });

  test("setiap status dijumlahkan per murid dan persentase memakai sesi tercatat", () => {
    const rows = summarizeStudentAttendance(
      [agenda("a", "2026-12-01"), agenda("b", "2026-12-02"), agenda("c", "2026-12-03"), agenda("d", "2026-12-04")],
      [kehadiran("a", "hadir"), kehadiran("b", "sakit"), kehadiran("c", "izin"), kehadiran("d", "alfa")],
    );
    assert.deepEqual(
      rows.map((r) => ({ sesi: r.sesi, hadir: r.hadir, sakit: r.sakit, izin: r.izin, alfa: r.alfa, persen: r.persenHadir })),
      [{ sesi: 4, hadir: 1, sakit: 1, izin: 1, alfa: 1, persen: 25 }],
    );
  });

  test("murid, guru, rombel, dan mapel yang berbeda tidak tercampur", () => {
    const rows = summarizeStudentAttendance(
      [agenda("a", "2026-12-01"), agenda("b", "2026-12-01", { guru_id: "guru-2", guru_nama: "Guru Dua" })],
      [kehadiran("a", "hadir"), kehadiran("a", "dispensasi", "murid-2"), kehadiran("b", "bolos_kelas")],
    );
    assert.equal(rows.length, 3);
    assert.equal(rows.find((r) => r.student_id === "murid-1" && r.guru_id === "guru-1")?.hadir, 1);
    assert.equal(rows.find((r) => r.student_id === "murid-1" && r.guru_id === "guru-2")?.bolos, 1);
    assert.equal(rows.find((r) => r.student_id === "murid-2")?.dispensasi, 1);
  });
});
