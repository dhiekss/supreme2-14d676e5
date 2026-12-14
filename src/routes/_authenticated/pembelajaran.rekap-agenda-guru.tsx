import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { BookOpen, CheckCircle2, XCircle, AlertCircle, Users, Download, RefreshCw, ClipboardList, Search, Eye, Pencil, TableIcon, ArrowUpDown, Trash2 } from "lucide-react";
import { getRekapAgendaGuru, listRekapOptions, bulkDeleteAgenda, bulkUpdateAgendaStatus } from "@/lib/rekap-agenda.functions";
import { getAgendaDetail } from "@/lib/agenda-guru.functions";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as XLSX from "xlsx";

function firstOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}
function lastOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}

const optsQO = queryOptions({
  queryKey: ["rekap-agenda-options"],
  queryFn: () => listRekapOptions(),
});

export const Route = createFileRoute("/_authenticated/pembelajaran/rekap-agenda-guru")({
  head: () => ({
    meta: [
      { title: "Rekap Agenda Guru — SUPREME XPOES" },
      { name: "description", content: "Rekap agenda mengajar dan kehadiran murid berdasarkan isian Agenda Guru." },
      { property: "og:title", content: "Rekap Agenda Guru — SUPREME XPOES" },
      { property: "og:description", content: "Analisis agenda mengajar dan rekap kehadiran murid per guru, rombel, dan mata pelajaran." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(optsQO),
  component: RekapAgendaGuruPage,
  errorComponent: ({ error }) => <div className="text-destructive p-6">Gagal memuat: {(error as Error).message}</div>,
});

function RekapAgendaGuruPage() {
  const opts = useSuspenseQuery(optsQO).data;
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(lastOfMonth());
  const [guruId, setGuruId] = useState<string>("all");
  const [rombelId, setRombelId] = useState<string>("all");

  const dataQ = useQuery({
    queryKey: ["rekap-agenda-guru", from, to, guruId, rombelId],
    queryFn: () =>
      getRekapAgendaGuru({
        data: {
          from,
          to,
          guruId: guruId === "all" ? undefined : guruId,
          rombelId: rombelId === "all" ? undefined : rombelId,
        },
      }),
    placeholderData: (prev) => prev,
  });

  const d = dataQ.data;

  const kpi = d?.kpi ?? { total: 0, masuk: 0, tidakTugas: 0, tidakTanpa: 0, withTp: 0, guruAktif: 0, rombelAktif: 0, kehadiranPct: 0 };

  const perGuruSorted = useMemo(() => d?.perGuru ?? [], [d]);

  const handleExport = () => {
    if (!d) return;
    const wb = XLSX.utils.book_new();
    const wsGuru = XLSX.utils.json_to_sheet(
      perGuruSorted.map((g: any) => ({
        Nama: g.guru_nama,
        NIP: g.guru_nip,
        Total: g.total,
        Masuk: g.masuk,
        "Tidak Masuk + Tugas": g.tidak_tugas,
        "Tidak Masuk": g.tidak_tanpa,
        "Dengan TP": g.with_tp,
      })),
    );
    XLSX.utils.book_append_sheet(wb, wsGuru, "Per Guru");
    const wsAll = XLSX.utils.json_to_sheet(
      d.rows.map((r: any) => ({
        Tanggal: r.tanggal,
        "Jam ke": r.jam_ke,
        Guru: r.guru_nama,
        NIP: r.guru_nip,
        Rombel: r.rombel_name,
        Mapel: r.mapel_nama,
        Status: r.guru_status,
        "TP": r.tp_manual,
        Materi: r.materi_detail,
        Hadir: r.hadir,
        Sakit: r.sakit,
        Izin: r.izin,
        Dispensasi: r.dispensasi,
        Bolos: r.bolos,
        Alfa: r.alfa,
      })),
    );
    XLSX.utils.book_append_sheet(wb, wsAll, "Detail");

    // Lembar kehadiran murid: detail per murid yang diinput guru pada agenda
    const agendaMap = new Map((d.rows as any[]).map((r) => [r.id, r]));
    const statusLabel = (s: string) =>
      s === "bolos_kelas" ? "Bolos" : s ? s.charAt(0).toUpperCase() + s.slice(1) : "—";
    const kehRows = ((d as any).kehDetail ?? [])
      .map((k: any) => {
        const a = agendaMap.get(k.kbm_agenda_id);
        if (!a) return null;
        return {
          Tanggal: a.tanggal,
          Guru: a.guru_nama,
          Rombel: a.rombel_name,
          Mapel: a.mapel_nama,
          "Jam ke": a.jam_ke,
          NIS: k.student_nis,
          "Nama Murid": k.student_nama,
          Status: statusLabel(k.status),
        };
      })
      .filter(Boolean)
      .sort((a: any, b: any) =>
        String(a.Tanggal).localeCompare(String(b.Tanggal)) ||
        String(a.Guru).localeCompare(String(b.Guru)) ||
        String(a.Rombel).localeCompare(String(b.Rombel)) ||
        (a["Jam ke"] ?? 0) - (b["Jam ke"] ?? 0) ||
        String(a["Nama Murid"]).localeCompare(String(b["Nama Murid"])),
      );
    const wsKeh = XLSX.utils.json_to_sheet(kehRows);
    wsKeh["!cols"] = [{ wch: 12 }, { wch: 26 }, { wch: 14 }, { wch: 28 }, { wch: 8 }, { wch: 12 }, { wch: 30 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsKeh, "Kehadiran Murid");

    // Lembar per guru: agenda dikelompokkan berdasarkan Rombel lalu Mapel
    const byGuru = new Map<string, any[]>();
    for (const r of d.rows as any[]) {
      const arr = byGuru.get(r.guru_nama) ?? [];
      arr.push(r);
      byGuru.set(r.guru_nama, arr);
    }
    const usedNames = new Set<string>();
    const sanitize = (name: string) => name.replace(/[\\/?*\[\]:]/g, "").slice(0, 28) || "Guru";
    for (const [guruNama, guruRows] of [...byGuru.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      let sheetName = sanitize(guruNama);
      let n = 2;
      while (usedNames.has(sheetName)) sheetName = `${sanitize(guruNama)} (${n++})`;
      usedNames.add(sheetName);
      const groups = new Map<string, any[]>();
      for (const r of guruRows) {
        const key = `${r.rombel_name}|||${r.mapel_nama}`;
        const arr = groups.get(key) ?? [];
        arr.push(r);
        groups.set(key, arr);
      }
      const aoa: any[][] = [[`Rekap Agenda Guru: ${guruNama}`], [`Periode: ${from} s.d. ${to}`], []];
      for (const [key, list] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
        const [rombel, mapel] = key.split("|||");
        list.sort((a: any, b: any) => String(a.tanggal).localeCompare(String(b.tanggal)) || (a.jam_ke ?? 0) - (b.jam_ke ?? 0));
        aoa.push([`Rombel: ${rombel} — Mapel: ${mapel}`]);
        aoa.push(["Tanggal", "Jam ke", "Status", "TP", "Materi", "Hadir", "Sakit", "Izin", "Dispensasi", "Bolos", "Alfa"]);
        for (const r of list) {
          aoa.push([r.tanggal, r.jam_ke, r.guru_status, r.tp_manual ?? "", r.materi_detail ?? "", r.hadir ?? 0, r.sakit ?? 0, r.izin ?? 0, r.dispensasi ?? 0, r.bolos ?? 0, r.alfa ?? 0]);
          // Detail kehadiran murid yang diinput pada agenda ini
          const det = ((d as any).kehDetail ?? []).filter((k: any) => k.kbm_agenda_id === r.id);
          det.sort((a: any, b: any) => String(a.student_nama).localeCompare(String(b.student_nama)));
          for (const k of det) {
            aoa.push(["", "", `• ${k.student_nama}${k.student_nis ? ` (${k.student_nis})` : ""}`, statusLabel(k.status)]);
          }
        }
        aoa.push([]);
      }
      const wsGuruSheet = XLSX.utils.aoa_to_sheet(aoa);
      wsGuruSheet["!cols"] = [{ wch: 14 }, { wch: 8 }, { wch: 40 }, { wch: 40 }, { wch: 60 }, { wch: 7 }, { wch: 7 }, { wch: 7 }, { wch: 11 }, { wch: 7 }, { wch: 7 }];
      XLSX.utils.book_append_sheet(wb, wsGuruSheet, sheetName);
    }
    XLSX.writeFile(wb, `rekap-agenda-guru-${from}_${to}.xlsx`);
  };

  return (
    <div className="min-w-0 w-full overflow-hidden p-4 sm:p-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <ClipboardList className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" /> Rekap Agenda Guru
          </h1>
          <p className="text-muted-foreground text-xs sm:text-sm">Analisis pelaksanaan agenda KBM guru berdasarkan rentang tanggal.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-wrap gap-2 items-end w-full md:w-auto">
          <div>
            <div className="text-xs text-muted-foreground">Dari</div>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full lg:w-40" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Sampai</div>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full lg:w-40" />
          </div>
          <Select value={guruId} onValueChange={setGuruId}>
            <SelectTrigger className="w-full lg:w-56 col-span-2 sm:col-span-2"><SelectValue placeholder="Semua Guru" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Guru</SelectItem>
              {opts.guru.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.nama}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={rombelId} onValueChange={setRombelId}>
            <SelectTrigger className="w-full lg:w-48 col-span-2 sm:col-span-2"><SelectValue placeholder="Semua Rombel" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Rombel</SelectItem>
              {opts.rombel.map((r: any) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => dataQ.refetch()} disabled={dataQ.isFetching} className="w-full lg:w-auto">
            <RefreshCw className={`h-4 w-4 mr-1 ${dataQ.isFetching ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button onClick={handleExport} disabled={!d} className="w-full lg:w-auto">
            <Download className="h-4 w-4 mr-1" /> Excel
          </Button>
        </div>

      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <KpiCard icon={<ClipboardList className="h-4 w-4" />} label="Total Agenda" value={kpi.total} />
        <KpiCard icon={<CheckCircle2 className="h-4 w-4 text-green-600" />} label="Kehadiran" value={`${kpi.kehadiranPct}%`} sub={`${kpi.masuk}/${kpi.total} sesi`} />
        <KpiCard icon={<BookOpen className="h-4 w-4 text-blue-600" />} label="Dengan TP" value={kpi.withTp} />
        <KpiCard icon={<Users className="h-4 w-4 text-purple-600" />} label="Guru Aktif" value={kpi.guruAktif} />
        <KpiCard icon={<Users className="h-4 w-4 text-orange-600" />} label="Rombel Aktif" value={kpi.rombelAktif} />
        <KpiCard icon={<AlertCircle className="h-4 w-4 text-yellow-600" />} label="Tidak Masuk + Tugas" value={kpi.tidakTugas} />
        <KpiCard icon={<XCircle className="h-4 w-4 text-red-600" />} label="Tidak Masuk" value={kpi.tidakTanpa} />
      </div>

      <Tabs defaultValue="tabel">
        <TabsList className="grid grid-cols-4 w-full sm:w-auto sm:inline-flex">
          <TabsTrigger value="tabel"><TableIcon className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Tabel</span></TabsTrigger>
          <TabsTrigger value="per-guru">Per Guru</TabsTrigger>
          <TabsTrigger value="detail">Detail</TabsTrigger>
          <TabsTrigger value="kehadiran-murid" className="px-2 sm:px-3">
            <span className="hidden sm:inline">Kehadiran Murid</span><span className="sm:hidden">Murid</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tabel">
          <TabelKehadiranGuru
            sessions={d?.sessions ?? []}
            rombelOpts={opts.rombel}
          />
        </TabsContent>

        <TabsContent value="per-guru">
          <Card>
            <CardHeader><CardTitle>Rekap Per Guru</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Guru</TableHead>
                    <TableHead>NIP</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Masuk</TableHead>
                    <TableHead className="text-right">Tidak + Tugas</TableHead>
                    <TableHead className="text-right">Tidak Masuk</TableHead>
                    <TableHead className="text-right">Dengan TP</TableHead>
                    <TableHead className="text-right">Kehadiran</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {perGuruSorted.length === 0 && (
                    <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">Tidak ada data.</TableCell></TableRow>
                  )}
                  {perGuruSorted.map((g: any) => {
                    const pct = g.total ? Math.round((g.masuk / g.total) * 1000) / 10 : 0;
                    return (
                      <TableRow key={g.guru_id ?? g.guru_nama}>
                        <TableCell className="font-medium">{g.guru_nama}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{g.guru_nip}</TableCell>
                        <TableCell className="text-right">{g.total}</TableCell>
                        <TableCell className="text-right text-green-700">{g.masuk}</TableCell>
                        <TableCell className="text-right text-yellow-700">{g.tidak_tugas}</TableCell>
                        <TableCell className="text-right text-red-700">{g.tidak_tanpa}</TableCell>
                        <TableCell className="text-right">{g.with_tp}</TableCell>
                        <TableCell className="text-right">{pct}%</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="detail">
          <Card>
            <CardHeader><CardTitle>Detail Agenda</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Jam</TableHead>
                    <TableHead>Guru</TableHead>
                    <TableHead>Rombel</TableHead>
                    <TableHead>Mapel</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>TP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(d?.rows ?? []).length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Tidak ada data.</TableCell></TableRow>
                  )}
                  {(d?.rows ?? []).map((r: any) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.tanggal}</TableCell>
                      <TableCell>{r.jam_ke}</TableCell>
                      <TableCell>{r.guru_nama}</TableCell>
                      <TableCell>{r.rombel_name}</TableCell>
                      <TableCell>{r.mapel_nama}</TableCell>
                      <TableCell>{statusBadge(r.guru_status)}</TableCell>
                      <TableCell className="max-w-xs truncate" title={r.tp_manual}>{r.tp_manual}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="kehadiran-murid">
          <RekapKehadiranMurid rows={d?.studentRecap ?? []} from={from} to={to} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function RekapKehadiranMurid({ rows, from, to }: { rows: any[]; from: string; to: string }) {
  const [search, setSearch] = useState("");
  const [rombelFilter, setRombelFilter] = useState("all");
  const [mapelFilter, setMapelFilter] = useState("all");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 25;

  const rombels = useMemo(
    () => [...new Map(rows.map((r) => [r.rombel_id, { id: r.rombel_id, name: r.rombel_name }])).values()].sort((a, b) => a.name.localeCompare(b.name, "id")),
    [rows],
  );
  const mapels = useMemo(
    () => [...new Map(rows.map((r) => [r.mapel_id, { id: r.mapel_id, name: r.mapel_nama }])).values()].sort((a, b) => a.name.localeCompare(b.name, "id")),
    [rows],
  );
  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("id");
    return rows.filter((r) => {
      if (rombelFilter !== "all" && r.rombel_id !== rombelFilter) return false;
      if (mapelFilter !== "all" && r.mapel_id !== mapelFilter) return false;
      if (!needle) return true;
      return [r.student_nama, r.student_nis, r.guru_nama, r.rombel_name, r.mapel_nama]
        .some((value) => String(value ?? "").toLocaleLowerCase("id").includes(needle));
    });
  }, [rows, search, rombelFilter, mapelFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  useEffect(() => setPage(1), [search, rombelFilter, mapelFilter]);

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filtered.map((r, index) => ({
      No: index + 1,
      NIS: r.student_nis,
      "Nama Murid": r.student_nama,
      Rombel: r.rombel_name,
      "Mata Pelajaran": r.mapel_nama,
      Guru: r.guru_nama,
      NIP: r.guru_nip,
      "Sesi Tercatat": r.sesi,
      Hadir: r.hadir,
      Sakit: r.sakit,
      Izin: r.izin,
      Dispensasi: r.dispensasi,
      Bolos: r.bolos,
      Alfa: r.alfa,
      "Persentase Hadir": r.persenHadir / 100,
    })));
    ws["!cols"] = [{ wch: 5 }, { wch: 14 }, { wch: 30 }, { wch: 18 }, { wch: 28 }, { wch: 28 }, { wch: 20 }, { wch: 12 }, ...Array(6).fill({ wch: 10 }), { wch: 18 }];
    const lastColumn = XLSX.utils.encode_col(14);
    for (let row = 2; row <= filtered.length + 1; row++) ws[`${lastColumn}${row}`]!.z = "0.0%";
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Kehadiran Murid");
    XLSX.writeFile(wb, `rekap-kehadiran-murid-${from}_${to}.xlsx`);
  };

  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg"><Users className="h-5 w-5" /> Rekap Kehadiran Murid</CardTitle>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">Dihitung per sesi dari status murid yang diinput guru pada Agenda Guru. Salinan status pada jam lain dalam sesi yang sama tidak dihitung ulang.</p>
        </div>
        <Button variant="outline" onClick={exportExcel} disabled={filtered.length === 0} className="w-full sm:w-auto shrink-0">
          <Download className="h-4 w-4 mr-1" /> Export Excel
        </Button>
      </CardHeader>
      <CardContent className="min-w-0 space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_220px_240px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, NIS, guru, rombel, atau mapel..." className="pl-9" />
          </div>
          <Select value={rombelFilter} onValueChange={setRombelFilter}>
            <SelectTrigger><SelectValue placeholder="Semua Rombel" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Rombel</SelectItem>
              {rombels.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={mapelFilter} onValueChange={setMapelFilter}>
            <SelectTrigger><SelectValue placeholder="Semua Mapel" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Mapel</SelectItem>
              {mapels.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 max-w-full overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No</TableHead>
                <TableHead>Nama Murid</TableHead>
                <TableHead>NIS</TableHead>
                <TableHead>Rombel</TableHead>
                <TableHead>Mapel</TableHead>
                <TableHead>Guru</TableHead>
                <TableHead className="text-right">Sesi</TableHead>
                <TableHead className="text-right" title="Hadir">H</TableHead>
                <TableHead className="text-right" title="Sakit">S</TableHead>
                <TableHead className="text-right" title="Izin">I</TableHead>
                <TableHead className="text-right" title="Dispensasi">D</TableHead>
                <TableHead className="text-right" title="Bolos Kelas">B</TableHead>
                <TableHead className="text-right" title="Alfa">A</TableHead>
                <TableHead className="text-right">% Hadir</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRows.length === 0 && (
                <TableRow><TableCell colSpan={14} className="py-8 text-center text-muted-foreground">Belum ada kehadiran murid yang diinput pada filter ini.</TableCell></TableRow>
              )}
              {visibleRows.map((r, index) => (
                <TableRow key={r.key}>
                  <TableCell>{(safePage - 1) * PAGE_SIZE + index + 1}</TableCell>
                  <TableCell className="min-w-44 font-medium">{r.student_nama}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{r.student_nis || "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.rombel_name}</TableCell>
                  <TableCell className="min-w-40">{r.mapel_nama}</TableCell>
                  <TableCell className="min-w-44">{r.guru_nama}</TableCell>
                  <TableCell className="text-right">{r.sesi}</TableCell>
                  <TableCell className="text-right">{r.hadir}</TableCell>
                  <TableCell className="text-right">{r.sakit}</TableCell>
                  <TableCell className="text-right">{r.izin}</TableCell>
                  <TableCell className="text-right">{r.dispensasi}</TableCell>
                  <TableCell className="text-right">{r.bolos}</TableCell>
                  <TableCell className="text-right">{r.alfa}</TableCell>
                  <TableCell className="text-right font-semibold">{r.persenHadir}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="text-muted-foreground">{filtered.length} baris rekap · Halaman {safePage} dari {pageCount}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Sebelumnya</Button>
            <Button variant="outline" size="sm" disabled={safePage >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>Berikutnya</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function KpiCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground text-xs">{icon}<span>{label}</span></div>
        <div className="text-2xl font-bold mt-1">{value}</div>
        {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function statusBadge(s: string) {
  if (s === "masuk") return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Masuk</Badge>;
  if (s === "tidak_masuk_dengan_tugas") return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">Tidak + Tugas</Badge>;
  if (s === "tidak_masuk_tanpa_tugas") return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Tidak Masuk</Badge>;
  return <Badge variant="secondary">{s}</Badge>;
}

type SortKey = "tanggal" | "jam" | "rombel" | "guru" | "mapel" | "status";

function TabelKehadiranGuru({ sessions, rombelOpts }: { sessions: any[]; rombelOpts: any[] }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const doBulkDelete = useServerFn(bulkDeleteAgenda);
  const doBulkUpdate = useServerFn(bulkUpdateAgendaStatus);
  const [search, setSearch] = useState("");
  const [statusF, setStatusF] = useState<string>("all");
  const [rombelF, setRombelF] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [sortKey, setSortKey] = useState<SortKey>("tanggal");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<string>("masuk");
  const [busy, setBusy] = useState(false);

  const [detail, setDetail] = useState<any | null>(null);

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    let out = sessions.filter((x) => {
      if (statusF !== "all" && x.guru_status !== statusF) return false;
      if (rombelF !== "all" && x.rombel_id !== rombelF) return false;
      if (dateFrom && (x.tanggal ?? "") < dateFrom) return false;
      if (dateTo && (x.tanggal ?? "") > dateTo) return false;
      if (!s) return true;
      return (
        (x.guru_nama ?? "").toLowerCase().includes(s) ||
        (x.rombel_name ?? "").toLowerCase().includes(s) ||
        (x.mapel_nama ?? "").toLowerCase().includes(s)
      );
    });
    const cmp = (a: any, b: any) => {
      let va: any = "";
      let vb: any = "";
      if (sortKey === "tanggal") {
        va = `${a.tanggal ?? ""}-${String(a.jam_list[0] ?? 0).padStart(2, "0")}`;
        vb = `${b.tanggal ?? ""}-${String(b.jam_list[0] ?? 0).padStart(2, "0")}`;
      } else if (sortKey === "jam") {
        va = a.jam_list[0] ?? 0;
        vb = b.jam_list[0] ?? 0;
      } else if (sortKey === "rombel") { va = a.rombel_name; vb = b.rombel_name; }
      else if (sortKey === "guru") { va = a.guru_nama; vb = b.guru_nama; }
      else if (sortKey === "mapel") { va = a.mapel_nama; vb = b.mapel_nama; }
      else { va = a.guru_status; vb = b.guru_status; }
      const r = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
      return sortDir === "asc" ? r : -r;
    };
    return [...out].sort(cmp);
  }, [sessions, search, statusF, rombelF, dateFrom, dateTo, sortKey, sortDir]);


  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(k); setSortDir("asc"); }
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(rows.map((r) => ({
      Tanggal: r.tanggal, Jam: r.jam_label, Rombel: r.rombel_name, Guru: r.guru_nama,
      Mapel: r.mapel_nama, Status: r.guru_status, Jml: r.jml,
      H: r.hadir, S: r.sakit, I: r.izin, D: r.dispensasi, B: r.bolos, A: r.alfa,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Tabel Kehadiran");
    XLSX.writeFile(wb, `tabel-kehadiran-guru.xlsx`);
  };




  const selectedAgendaIds = useMemo(() => {
    const ids: string[] = [];
    for (const r of rows as any[]) {
      if (selected.has(r.key)) ids.push(...(r.agenda_ids ?? []));
    }
    return ids;
  }, [rows, selected]);
  const allSelected = rows.length > 0 && rows.every((r: any) => selected.has(r.key));
  const someSelected = selected.size > 0 && !allSelected;

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(rows.map((r: any) => r.key)));
  };
  const toggleOne = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const refreshData = async () => {
    await qc.invalidateQueries({ queryKey: ["rekap-agenda-guru"] });
    setSelected(new Set());
  };

  const handleBulkDelete = async () => {
    if (selectedAgendaIds.length === 0) return;
    setBusy(true);
    try {
      const res = await doBulkDelete({ data: { agendaIds: selectedAgendaIds } });
      toast.success(`${res.deleted} baris agenda dihapus.`);
      setConfirmDelete(false);
      await refreshData();
    } catch (e: any) {
      toast.error(`Gagal menghapus: ${e.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedAgendaIds.length === 0) return;
    setBusy(true);
    try {
      const res = await doBulkUpdate({
        data: { agendaIds: selectedAgendaIds, guru_status: bulkStatus as any },
      });
      toast.success(`${res.updated} baris agenda diperbarui.`);
      setEditOpen(false);
      await refreshData();
    } catch (e: any) {
      toast.error(`Gagal memperbarui: ${e.message || e}`);
    } finally {
      setBusy(false);
    }
  };


  return (
    <>
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg"><TableIcon className="h-5 w-5 shrink-0" />Tabel Kehadiran Guru</CardTitle>
            <div className="text-xs sm:text-sm text-muted-foreground mt-1">Detail kehadiran guru per sesi pembelajaran</div>
          </div>
          <Button variant="outline" onClick={exportExcel} className="w-full sm:w-auto shrink-0">
            <Download className="h-4 w-4 mr-1" /> Export Excel
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-2 items-center">
            <div className="relative sm:col-span-2 lg:flex-1 lg:min-w-[220px]">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari guru, rombel, atau mapel..." className="pl-9" />
            </div>
            <Select value={statusF} onValueChange={setStatusF}>
              <SelectTrigger className="w-full lg:w-44"><SelectValue placeholder="Semua Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="masuk">Masuk</SelectItem>
                <SelectItem value="tidak_masuk_dengan_tugas">Tidak + Tugas</SelectItem>
                <SelectItem value="tidak_masuk_tanpa_tugas">Tidak Masuk</SelectItem>
              </SelectContent>
            </Select>
            <Select value={rombelF} onValueChange={setRombelF}>
              <SelectTrigger className="w-full lg:w-44"><SelectValue placeholder="Semua Rombel" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Rombel</SelectItem>
                {rombelOpts.map((r: any) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <label className="text-xs text-muted-foreground whitespace-nowrap">Dari</label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="flex-1 lg:w-40" />
            </div>
            <div className="flex items-center gap-1">
              <label className="text-xs text-muted-foreground whitespace-nowrap">Sampai</label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="flex-1 lg:w-40" />
            </div>
            {(dateFrom || dateTo) && (
              <Button variant="ghost" size="sm" onClick={() => { setDateFrom(""); setDateTo(""); }} className="w-full sm:w-auto">Reset</Button>
            )}


          </div>

          {selected.size > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-md border bg-muted/40 p-2">
              <div className="text-sm">
                <span className="font-semibold">{selected.size}</span> sesi terpilih
                <span className="text-muted-foreground"> · {selectedAgendaIds.length} baris agenda</span>
              </div>
              <div className="flex flex-wrap gap-2 sm:ml-auto">
                <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4 mr-1" /> Ubah Status
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="h-4 w-4 mr-1" /> Hapus
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Batal</Button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelected ? true : someSelected ? "indeterminate" : false}
                      onCheckedChange={toggleAll}
                      aria-label="Pilih semua"
                    />
                  </TableHead>
                  <SortHead label="Tanggal" active={sortKey === "tanggal"} dir={sortDir} onClick={() => toggleSort("tanggal")} />
                  <SortHead label="Jam" active={sortKey === "jam"} dir={sortDir} onClick={() => toggleSort("jam")} />

                  <SortHead label="Rombel" active={sortKey === "rombel"} dir={sortDir} onClick={() => toggleSort("rombel")} />
                  <SortHead label="Guru" active={sortKey === "guru"} dir={sortDir} onClick={() => toggleSort("guru")} />
                  <SortHead label="Mapel" active={sortKey === "mapel"} dir={sortDir} onClick={() => toggleSort("mapel")} />
                  <SortHead label="Status" active={sortKey === "status"} dir={sortDir} onClick={() => toggleSort("status")} />
                  <TableHead>Jml</TableHead>
                  <TableHead className="text-green-600">H</TableHead>
                  <TableHead className="text-yellow-500">S</TableHead>
                  <TableHead className="text-blue-600">I</TableHead>
                  <TableHead className="text-purple-600">D</TableHead>
                  <TableHead className="text-orange-600">B</TableHead>
                  <TableHead className="text-red-600">A</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow><TableCell colSpan={15} className="text-center text-muted-foreground">Tidak ada data.</TableCell></TableRow>
                )}
                {rows.map((r) => (
                  <TableRow key={r.key} data-state={selected.has(r.key) ? "selected" : undefined}>
                    <TableCell>
                      <Checkbox
                        checked={selected.has(r.key)}
                        onCheckedChange={() => toggleOne(r.key)}
                        aria-label="Pilih baris"
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{r.tanggal}</TableCell>
                    <TableCell>{r.jam_label}</TableCell>

                    <TableCell>{r.rombel_name}</TableCell>
                    <TableCell className="max-w-[180px] truncate" title={r.guru_nama}>{r.guru_nama}</TableCell>
                    <TableCell className="max-w-[180px] truncate" title={r.mapel_nama}>{r.mapel_nama}</TableCell>
                    <TableCell>{statusBadge(r.guru_status)}</TableCell>
                    <TableCell><Badge variant="outline">{r.jml}</Badge></TableCell>
                    <TableCell><TallyPill n={r.hadir} color="bg-green-500" /></TableCell>
                    <TableCell><TallyPill n={r.sakit} color="bg-yellow-500" /></TableCell>
                    <TableCell><TallyPill n={r.izin} color="bg-blue-500" /></TableCell>
                    <TableCell><TallyPill n={r.dispensasi} color="bg-purple-500" /></TableCell>
                    <TableCell><TallyPill n={r.bolos} color="bg-orange-500" /></TableCell>
                    <TableCell><TallyPill n={r.alfa} color="bg-red-500" /></TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Edit di Agenda Guru"
                          onClick={() => navigate({ to: "/pembelajaran/agenda-guru" })}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Lihat detail isian"
                          onClick={() => setDetail(r)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {selected.size} sesi agenda?</AlertDialogTitle>
            <AlertDialogDescription>
              Tindakan ini akan menghapus {selectedAgendaIds.length} baris agenda beserta data kehadiran murid terkait. Tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={handleBulkDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {busy ? "Menghapus…" : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle>Ubah Status Kehadiran Guru</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">
              Terapkan status baru pada {selected.size} sesi ({selectedAgendaIds.length} baris agenda).
            </div>
            <Select value={bulkStatus} onValueChange={setBulkStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="masuk">Masuk</SelectItem>
                <SelectItem value="tidak_masuk_dengan_tugas">Tidak Masuk + Tugas</SelectItem>
                <SelectItem value="tidak_masuk_tanpa_tugas">Tidak Masuk</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)} disabled={busy}>Batal</Button>
            <Button onClick={handleBulkUpdate} disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DetailDialog session={detail} onClose={() => setDetail(null)} />
    </>
  );

}

function SortHead({ label, active, dir, onClick }: { label: string; active: boolean; dir: "asc" | "desc"; onClick: () => void }) {
  return (
    <TableHead>
      <button className="flex items-center gap-1 hover:text-foreground" onClick={onClick}>
        {label}
        <ArrowUpDown className={`h-3 w-3 ${active ? "opacity-100" : "opacity-40"} ${active && dir === "desc" ? "rotate-180" : ""}`} />
      </button>
    </TableHead>
  );
}

function TallyPill({ n, color }: { n: number; color: string }) {
  return (
    <span className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-full text-white text-xs font-semibold ${color}`}>
      {n}
    </span>
  );
}

function DetailDialog({ session, onClose }: { session: any | null; onClose: () => void }) {
  const getDetail = useServerFn(getAgendaDetail);
  const open = !!session;
  const dQ = useQuery({
    queryKey: ["agenda-detail-rekap", session?.key],
    queryFn: () =>
      getDetail({
        data: {
          guruId: session.guru_id,
          tanggal: session.tanggal,
          rombelId: session.rombel_id,
          mataPelajaranId: session.mapel_id,
          jamList: session.jam_list,
        },
      }),
    enabled: open && !!session?.guru_id && !!session?.rombel_id && !!session?.mapel_id,
  });

  const kehadiranMap: Record<string, string> = dQ.data?.kehadiran ?? {};
  const students: any[] = dQ.data?.students ?? [];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Detail Isian Agenda KBM</DialogTitle>
        </DialogHeader>
        {session && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <Info label="Tanggal" value={session.tanggal} />
              <Info label="Jam ke" value={session.jam_label} />
              <Info label="Rombel" value={session.rombel_name} />
              <Info label="Mapel" value={session.mapel_nama} />
              <Info label="Guru" value={session.guru_nama} />
              <Info label="NIP" value={session.guru_nip || "—"} />
              <Info label="Status" value={<>{statusBadge(session.guru_status)}</>} />
              <Info label="Jml Murid" value={String(session.jml)} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <FieldBlock label="Tujuan Pembelajaran">{session.tp_manual || <span className="text-muted-foreground">—</span>}</FieldBlock>
              <FieldBlock label="Materi / Kegiatan">{session.materi_detail || <span className="text-muted-foreground">—</span>}</FieldBlock>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <FieldBlock label="Foto Dokumentasi">
                {dQ.data?.foto_dokumentasi ? (
                  <img src={dQ.data.foto_dokumentasi} alt="Foto" className="max-h-48 rounded border" />
                ) : (
                  <span className="text-muted-foreground text-sm">{dQ.isLoading ? "Memuat…" : "Belum diunggah"}</span>
                )}
              </FieldBlock>
              <FieldBlock label="TTD Guru">
                {dQ.data?.ttd_guru ? (
                  <img src={dQ.data.ttd_guru} alt="TTD" className="max-h-32 rounded border bg-white" />
                ) : (
                  <span className="text-muted-foreground text-sm">{dQ.isLoading ? "Memuat…" : "Belum ditandatangani"}</span>
                )}
              </FieldBlock>
            </div>

            <div>
              <div className="font-semibold text-sm mb-2">Kehadiran Murid ({students.length})</div>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Nama</TableHead>
                      <TableHead>NIS</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dQ.isLoading && (
                      <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Memuat…</TableCell></TableRow>
                    )}
                    {!dQ.isLoading && students.length === 0 && (
                      <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Tidak ada data murid.</TableCell></TableRow>
                    )}
                    {students.map((s: any, i: number) => (
                      <TableRow key={s.id}>
                        <TableCell>{i + 1}</TableCell>
                        <TableCell>{s.name}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{s.nis}</TableCell>
                        <TableCell>{kehadiranLabel(kehadiranMap[s.id])}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function FieldBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border rounded-md p-3">
      <div className="text-xs font-semibold text-muted-foreground mb-1">{label}</div>
      <div className="text-sm whitespace-pre-wrap">{children}</div>
    </div>
  );
}

function kehadiranLabel(v?: string) {
  if (!v) return <span className="text-muted-foreground text-xs">—</span>;
  const map: Record<string, { label: string; cls: string }> = {
    hadir: { label: "Hadir", cls: "bg-green-100 text-green-800" },
    sakit: { label: "Sakit", cls: "bg-yellow-100 text-yellow-800" },
    izin: { label: "Izin", cls: "bg-blue-100 text-blue-800" },
    dispensasi: { label: "Dispensasi", cls: "bg-purple-100 text-purple-800" },
    bolos_kelas: { label: "Bolos", cls: "bg-orange-100 text-orange-800" },
    alfa: { label: "Alfa", cls: "bg-red-100 text-red-800" },
  };
  const m = map[v] ?? { label: v, cls: "bg-muted" };
  return <Badge className={`${m.cls} hover:${m.cls}`}>{m.label}</Badge>;
}
