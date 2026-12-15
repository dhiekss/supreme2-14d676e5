import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { VoiceContent, VoiceSelect } from "@/components/suara-publik-page";
import { adminVoices, moderateVoice, deleteVoice } from "@/lib/suara-publik.functions";
import { VOICE_STATUSES, STATUS_LABELS } from "@/lib/suara-publik-schema";

const adminVoicesQO = (page: number) => queryOptions({ queryKey: ["admin-voices", page], queryFn: () => adminVoices({ data: { page } }) });
type Voice = Awaited<ReturnType<typeof adminVoices>>["rows"][number];
export const Route = createFileRoute("/_authenticated/suara-publik-admin")({
  head: () => ({ meta: [
    { title: "Pengelolaan Suara Publik — SUPREME" }, { name: "description", content: "Pengelolaan tanggapan, tindak lanjut, dan publikasi Suara Publik oleh admin SUPREME." },
    { property: "og:title", content: "Pengelolaan Suara Publik — SUPREME" }, { property: "og:description", content: "Tindak lanjut dan moderasi suara warga sekolah SUPREME." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(adminVoicesQO(0)),
  component: AdminPage,
  errorComponent: ({ error }) => <p className="p-6 text-destructive">{error instanceof Error ? error.message : "Halaman ini hanya dapat diakses admin."}</p>,
});
function AdminPage() {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Voice | null>(null);
  const [toDelete, setToDelete] = useState<Voice | null>(null);
  const { data } = useSuspenseQuery(adminVoicesQO(page));
  return <div className="space-y-6"><h1 className="text-2xl font-bold">Pengelolaan Suara Publik</h1><p className="text-sm text-muted-foreground">{data.count} kiriman</p><div className="divide-y">{data.rows.map((row) => <article key={row.id} className="py-5 space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{row.is_anonymous ? "Anonim" : row.nama_pengirim || "Tanpa nama"} · {row.peran_pengirim} · {row.is_published ? "Dipublikasikan" : "Tidak dipublikasikan"}</span><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setSelected(row)}>Tindak Lanjut</Button><Button variant="destructive" size="sm" onClick={() => setToDelete(row)}>Hapus</Button></div></div><VoiceContent row={row} /></article>)}{!data.rows.length && <p className="text-muted-foreground">Belum ada kiriman.</p>}</div><div className="flex justify-between items-center gap-3"><Button variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button><span className="text-sm">{page + 1} / {Math.max(1, Math.ceil(data.count / 20))}</span><Button variant="outline" disabled={(page + 1) * 20 >= data.count} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button></div>{toDelete && <DeleteDialog key={toDelete.id} row={toDelete} onClose={() => setToDelete(null)} />}{selected && <ModerationDialog key={selected.id} row={selected} onClose={() => setSelected(null)} />}</div>;
}
function DeleteDialog({ row, onClose }: { row: Voice; onClose: () => void }) {
  const qc = useQueryClient();
  const remove = useServerFn(deleteVoice);
  const mutation = useMutation({ mutationFn: () => remove({ data: { id: row.id } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin-voices"] }); void qc.invalidateQueries({ queryKey: ["published-voices"] }); toast.success("Suara publik dihapus"); onClose(); }, onError: (e) => toast.error(e.message) });
  return <AlertDialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Hapus suara publik?</AlertDialogTitle><AlertDialogDescription>"{row.judul}" akan dihapus permanen, termasuk dari Aspirasi Publik, dan tokennya tidak dapat dicek lagi.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={mutation.isPending}>Batal</AlertDialogCancel><AlertDialogAction disabled={mutation.isPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={(e) => { e.preventDefault(); mutation.mutate(); }}>{mutation.isPending ? "Menghapus…" : "Hapus"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}
function ModerationDialog({ row, onClose }: { row: Voice; onClose: () => void }) {
  const [status, setStatus] = useState(row.status ?? "menunggu");
  const [tanggapan, setTanggapan] = useState(row.tanggapan_admin ?? "");
  const [published, setPublished] = useState(row.is_published);
  const qc = useQueryClient();
  const save = useServerFn(moderateVoice);
  const mutation = useMutation({ mutationFn: () => {
    const selectedStatus = VOICE_STATUSES.find((s) => s === status);
    if (!selectedStatus) throw new Error("Pilih status yang valid");
    return save({ data: { id: row.id, status: selectedStatus, tanggapan, published } });
  }, onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin-voices"] }); void qc.invalidateQueries({ queryKey: ["published-voices"] }); toast.success("Tindak lanjut disimpan"); onClose(); }, onError: (e) => toast.error(e.message) });
  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Tindak Lanjut Suara Publik</DialogTitle></DialogHeader><p className="font-semibold break-words">{row.judul}</p><form className="space-y-5" onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}><VoiceSelect label="Status" value={STATUS_LABELS[status] ?? status} values={VOICE_STATUSES.map((s) => STATUS_LABELS[s] ?? s)} onChange={(label) => setStatus(VOICE_STATUSES.find((s) => STATUS_LABELS[s] === label) ?? "menunggu")} /><div className="space-y-2"><Label htmlFor="admin-response">Tanggapan Admin</Label><Textarea id="admin-response" rows={5} maxLength={5000} value={tanggapan} onChange={(e) => setTanggapan(e.target.value)} /></div><div className="space-y-2"><div className="flex items-center gap-2"><Checkbox id="publish-voice" checked={published} onCheckedChange={(v) => setPublished(v === true)} /><Label htmlFor="publish-voice">Publikasikan di Aspirasi Publik</Label></div><p className="text-xs text-muted-foreground">Judul, isi, kategori, status, dan tanggapan akan terlihat oleh semua orang. Pastikan isi tidak memuat data pribadi.</p></div><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Menyimpan…" : "Simpan Tindak Lanjut"}</Button></form></DialogContent></Dialog>;
}