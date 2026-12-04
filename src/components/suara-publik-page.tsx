import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { queryOptions, useSuspenseQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CheckCircle2, Copy, Megaphone, Search, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { submitVoice, checkVoice, publishedVoices } from "@/lib/suara-publik.functions";
import { voiceSchema, tokenSchema, PUBLIC_ROLES, VOICE_CATEGORIES, STATUS_LABELS } from "@/lib/suara-publik-schema";
import { VoiceTokenImage } from "@/components/voice-token-image";

export const publishedVoicesQO = (page: number) => queryOptions({ queryKey: ["published-voices", page], queryFn: () => publishedVoices({ data: { page } }), staleTime: 0 });
export function VoiceSelect({ label, value, values, onChange }: { label: string; value: string; values: readonly string[]; onChange: (value: string) => void }) {
  return <div className="space-y-2"><Label>{label}</Label><Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className="w-full"><SelectValue placeholder="Pilih kategori" /></SelectTrigger><SelectContent>{values.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select></div>;
}
export function VoiceContent({ row }: { row: { judul: string | null; isi: string | null; status: string | null; kategori: string | null; tanggapan_admin: string | null; created_at: string | null } }) {
  return <div className="space-y-4 min-w-0"><div className="flex flex-wrap gap-2"><Badge variant="secondary">{row.kategori}</Badge><Badge variant="outline">{STATUS_LABELS[row.status ?? "menunggu"] ?? row.status}</Badge></div><h3 className="text-lg font-semibold break-words">{row.judul}</h3><p className="whitespace-pre-wrap break-words text-sm">{row.isi}</p>{row.tanggapan_admin && <div className="border-l-4 border-primary pl-4"><p className="font-semibold text-sm mb-1">Tanggapan Admin</p><p className="whitespace-pre-wrap break-words text-sm">{row.tanggapan_admin}</p></div>}<p className="text-xs text-muted-foreground">{row.created_at ? new Date(row.created_at).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric" }) : ""}</p></div>;
}
export default function SuaraPublikPage() {
  const [tab, setTab] = useState("kirim");
  const [form, setForm] = useState({ nama: "", anonim: false, peran: "", kategori: "", judul: "", isi: "", website: "" });
  const [receipt, setReceipt] = useState("");
  const [token, setToken] = useState("");
  const [page, setPage] = useState(0);
  const send = useServerFn(submitVoice);
  const check = useServerFn(checkVoice);
  const { data: published } = useSuspenseQuery(publishedVoicesQO(page));
  const submit = useMutation({ mutationFn: () => send({ data: voiceSchema.parse(form) }), onSuccess: (result) => { setReceipt(result.token); setToken(result.token); setForm({ nama: "", anonim: false, peran: "", kategori: "", judul: "", isi: "", website: "" }); }, onError: (e) => toast.error(e.message) });
  const lookup = useMutation({ mutationFn: () => check({ data: tokenSchema.parse({ token }) }), onError: (e) => toast.error(e.message) });
  const update = (key: keyof typeof form, value: string | boolean) => setForm((old) => ({ ...old, [key]: value }));
  return <div className="min-h-screen bg-background text-foreground">
    <header className="border-b bg-card"><div className="max-w-4xl mx-auto px-4 py-5 flex items-center justify-between gap-4"><div className="flex items-center gap-3"><Megaphone className="h-7 w-7 text-primary" /><span className="font-bold">SUPREME</span></div><Button asChild variant="ghost" size="sm"><Link to="/auth"><ArrowLeft className="h-4 w-4" />Halaman Depan</Link></Button></div></header>
    <main className="max-w-4xl mx-auto px-4 py-8 md:py-12"><h1 className="text-3xl font-bold text-primary mb-8">Suara Publik</h1>
      <Tabs value={tab} onValueChange={setTab}><TabsList className="grid w-full grid-cols-3 h-auto mb-8"><TabsTrigger value="kirim" className="whitespace-normal">Kirim Suara</TabsTrigger><TabsTrigger value="status" className="whitespace-normal">Cek Status</TabsTrigger><TabsTrigger value="publik" className="whitespace-normal">Aspirasi Publik</TabsTrigger></TabsList>
        <TabsContent value="kirim">
          {receipt ? <section className="space-y-5 max-w-xl"><CheckCircle2 className="h-10 w-10 text-primary" /><h2 className="text-xl font-semibold">Suara Anda telah diterima</h2><p className="text-sm text-muted-foreground">Simpan token ini untuk memeriksa status dan tanggapan admin.</p><div className="flex items-center gap-2"><Input aria-label="Token kiriman" value={receipt} readOnly className="font-mono text-lg" /><Button variant="outline" size="icon" aria-label="Salin token" onClick={async () => { try { await navigator.clipboard.writeText(receipt); toast.success("Token disalin"); } catch { toast.error("Pilih dan salin token secara manual"); } }}><Copy className="h-4 w-4" /></Button></div><VoiceTokenImage token={receipt} /><div className="flex gap-3 flex-wrap"><Button onClick={() => { setTab("status"); lookup.mutate(); }}>Cek Status</Button><Button variant="outline" onClick={() => setReceipt("")}>Kirim Suara Lain</Button></div></section> :
          <form className="space-y-5 max-w-2xl" onSubmit={(e) => { e.preventDefault(); const result = voiceSchema.safeParse(form); if (!result.success) { toast.error(result.error.issues[0]?.message ?? "Lengkapi isian"); return; } submit.mutate(); }}>
            <div className="space-y-2"><Label htmlFor="voice-name">Nama{!form.anonim && " *"}</Label><Input id="voice-name" value={form.nama} disabled={form.anonim} required={!form.anonim} maxLength={100} onChange={(e) => update("nama", e.target.value)} /><div className="flex items-center gap-2 pt-1"><Checkbox id="voice-anonymous" checked={form.anonim} onCheckedChange={(v) => update("anonim", v === true)} /><Label htmlFor="voice-anonymous">Kirim sebagai anonim</Label></div></div>
            <div className="grid gap-5 sm:grid-cols-2"><VoiceSelect label="Kategori Peran *" value={form.peran} values={PUBLIC_ROLES} onChange={(v) => update("peran", v)} /><VoiceSelect label="Kategori Suara Publik *" value={form.kategori} values={VOICE_CATEGORIES} onChange={(v) => update("kategori", v)} /></div>
            <div className="space-y-2"><Label htmlFor="voice-title">Judul Suara Publik *</Label><Input id="voice-title" required minLength={3} maxLength={200} value={form.judul} onChange={(e) => update("judul", e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="voice-body">Isi Suara Publik *</Label><Textarea id="voice-body" required minLength={10} maxLength={5000} rows={6} value={form.isi} onChange={(e) => update("isi", e.target.value)} /><div className="text-xs text-muted-foreground text-right">{form.isi.length}/5000</div></div>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" hidden value={form.website} onChange={(e) => update("website", e.target.value)} />
            <Button type="submit" disabled={submit.isPending}><Send className="h-4 w-4" />{submit.isPending ? "Mengirim…" : "Kirim Suara Publik"}</Button>
          </form>}
        </TabsContent>
        <TabsContent value="status"><div className="max-w-2xl space-y-6"><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const result = tokenSchema.safeParse({ token }); if (!result.success) { toast.error(result.error.issues[0]?.message); return; } lookup.mutate(); }}><Label htmlFor="voice-token">Token Suara Publik</Label><div className="flex gap-2"><Input id="voice-token" required value={token} maxLength={32} className="font-mono min-w-0" onChange={(e) => { setToken(e.target.value); lookup.reset(); }} /><Button type="submit" aria-label="Cek Status" disabled={lookup.isPending}><Search className="h-4 w-4" /><span className="hidden sm:inline">Cek Status</span></Button></div></form>{lookup.isSuccess && (lookup.data ? <section className="border-t pt-6"><VoiceContent row={lookup.data} /></section> : <p className="text-muted-foreground">Token tidak ditemukan. Periksa kembali token Anda.</p>)}</div></TabsContent>
        <TabsContent value="publik"><div className="space-y-6">{published.rows.length === 0 ? <p className="text-muted-foreground py-8">Belum ada aspirasi yang dipublikasikan admin.</p> : published.rows.map((row) => <article key={row.id} className="border-b pb-6"><VoiceContent row={row} /></article>)}{published.count > 12 && <div className="flex items-center justify-between"><Button variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button><span className="text-sm">{page + 1} / {Math.ceil(published.count / 12)}</span><Button variant="outline" disabled={(page + 1) * 12 >= published.count} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button></div>}</div></TabsContent>
      </Tabs>
    </main>
  </div>;
}