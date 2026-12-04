import { createFileRoute } from "@tanstack/react-router";
import SuaraPublikPage, { publishedVoicesQO } from "@/components/suara-publik-page";

export const Route = createFileRoute("/suara-publik")({
  head: () => ({ meta: [
    { title: "Suara Publik — SUPREME" },
    { name: "description", content: "Sampaikan saran, kritik, aspirasi, masukan dan harapan; cek tindak lanjut dengan token Suara Publik SUPREME." },
    { property: "og:title", content: "Suara Publik — SUPREME" },
    { property: "og:description", content: "Suara warga sekolah dan masyarakat, cek status kiriman dan aspirasi yang dipublikasikan admin." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(publishedVoicesQO(0)),
  component: SuaraPublikPage,
  errorComponent: () => <div className="p-8 text-destructive">Suara Publik belum dapat dimuat. Silakan muat ulang halaman.</div>,
});