export const STUDENT_ATTENDANCE_STATUSES = ["hadir", "sakit", "izin", "dispensasi", "bolos_kelas", "alfa"] as const;

export type StudentAttendanceStatus = (typeof STUDENT_ATTENDANCE_STATUSES)[number];

export type AgendaForAttendanceRecap = {
  id: string;
  tanggal: string;
  guru_id: string | null;
  guru_nama: string;
  guru_nip: string;
  rombel_id: string | null;
  rombel_name: string;
  mapel_id: string | null;
  mapel_nama: string;
};

export type AgendaStudentAttendance = {
  kbm_agenda_id: string;
  student_id: string;
  student_nama: string;
  student_nis: string;
  status: string;
};

export type StudentAttendanceRecapRow = {
  key: string;
  student_id: string;
  student_nama: string;
  student_nis: string;
  guru_id: string | null;
  guru_nama: string;
  guru_nip: string;
  rombel_id: string | null;
  rombel_name: string;
  mapel_id: string | null;
  mapel_nama: string;
  sesi: number;
  hadir: number;
  sakit: number;
  izin: number;
  dispensasi: number;
  bolos: number;
  alfa: number;
  persenHadir: number;
};

/**
 * Agenda Guru menyalin status murid ke setiap jam dalam satu sesi. Rekap harus
 * memakai satu isian terlengkap per tanggal/guru/rombel/mapel, bukan per jam.
 */
export function summarizeStudentAttendance(
  agendas: AgendaForAttendanceRecap[],
  attendance: AgendaStudentAttendance[],
): StudentAttendanceRecapRow[] {
  const attendanceByAgenda = new Map<string, AgendaStudentAttendance[]>();
  for (const row of attendance) {
    const rows = attendanceByAgenda.get(row.kbm_agenda_id) ?? [];
    rows.push(row);
    attendanceByAgenda.set(row.kbm_agenda_id, rows);
  }

  const sessions = new Map<string, { agenda: AgendaForAttendanceRecap; rows: AgendaStudentAttendance[] }>();
  for (const agenda of agendas) {
    const sessionKey = [agenda.tanggal, agenda.guru_id ?? "", agenda.rombel_id ?? "", agenda.mapel_id ?? ""].join("|");
    const rows = attendanceByAgenda.get(agenda.id) ?? [];
    const current = sessions.get(sessionKey);
    if (
      !current ||
      rows.length > current.rows.length ||
      (rows.length === current.rows.length && agenda.id.localeCompare(current.agenda.id) < 0)
    ) {
      sessions.set(sessionKey, { agenda, rows });
    }
  }

  const recap = new Map<string, StudentAttendanceRecapRow>();
  for (const { agenda, rows } of sessions.values()) {
    for (const row of rows) {
      if (!STUDENT_ATTENDANCE_STATUSES.includes(row.status as StudentAttendanceStatus)) continue;
      const key = [row.student_id, agenda.guru_id ?? "", agenda.rombel_id ?? "", agenda.mapel_id ?? ""].join("|");
      const current = recap.get(key) ?? {
        key,
        student_id: row.student_id,
        student_nama: row.student_nama,
        student_nis: row.student_nis,
        guru_id: agenda.guru_id,
        guru_nama: agenda.guru_nama,
        guru_nip: agenda.guru_nip,
        rombel_id: agenda.rombel_id,
        rombel_name: agenda.rombel_name,
        mapel_id: agenda.mapel_id,
        mapel_nama: agenda.mapel_nama,
        sesi: 0,
        hadir: 0,
        sakit: 0,
        izin: 0,
        dispensasi: 0,
        bolos: 0,
        alfa: 0,
        persenHadir: 0,
      };
      current.sesi += 1;
      if (row.status === "bolos_kelas") current.bolos += 1;
      else current[row.status as Exclude<StudentAttendanceStatus, "bolos_kelas">] += 1;
      recap.set(key, current);
    }
  }

  return [...recap.values()]
    .map((row) => ({ ...row, persenHadir: row.sesi ? Math.round((row.hadir / row.sesi) * 1000) / 10 : 0 }))
    .sort((a, b) =>
      a.student_nama.localeCompare(b.student_nama, "id") ||
      a.rombel_name.localeCompare(b.rombel_name, "id") ||
      a.mapel_nama.localeCompare(b.mapel_nama, "id") ||
      a.guru_nama.localeCompare(b.guru_nama, "id"),
    );
}
