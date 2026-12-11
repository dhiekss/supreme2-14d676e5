import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "SUPREME — Sistem Pengelolaan Sekolah" },
    { name: "description", content: "Portal pengelolaan kegiatan sekolah, presensi, dan pembelajaran SUPREME." },
    { property: "og:title", content: "SUPREME — Sistem Pengelolaan Sekolah" },
    { property: "og:description", content: "Portal kegiatan dan administrasi sekolah SUPREME." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  ssr: false,
  component: IndexRedirect,
});

function IndexRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    // Decide from the locally stored session token without waiting on a
    // network token refresh, so the landing page appears immediately.
    let hasStored = false;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) ?? "";
        if (k.startsWith("sb-") && k.endsWith("-auth-token")) { hasStored = true; break; }
      }
    } catch { /* ignore */ }
    navigate({ to: hasStored ? "/dashboard" : "/auth", replace: true });
  }, [navigate]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-muted-foreground text-sm">Memuat…</div>
    </div>
  );
}
