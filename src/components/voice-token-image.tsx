import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function VoiceTokenImage({ token }: { token: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState("");

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 560;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const colors = getComputedStyle(element);
    ctx.fillStyle = colors.backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = colors.color;
    ctx.textAlign = "center";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("SUPREME · SUARA PUBLIK", 500, 95);
    ctx.font = "26px sans-serif";
    ctx.fillText("Token Kiriman", 500, 175);
    ctx.font = `bold ${token.length > 6 ? 34 : 100}px monospace`;
    ctx.fillText(token, 500, 295, 900);
    ctx.font = "24px sans-serif";
    ctx.fillText("Simpan kode ini untuk memeriksa tindak lanjut.", 500, 395);
    ctx.fillText("Jaga token Anda; jangan bagikan kepada orang lain.", 500, 440);
    setImage(canvas.toDataURL("image/png"));
  }, [token]);

  return <div ref={container} className="space-y-3 bg-card text-card-foreground">
    {image && <img src={image} alt={`Gambar token Suara Publik: ${token}`} width={1000} height={560} className="w-full h-auto rounded-md border" />}
    <Button variant="outline" disabled={!image} onClick={() => {
      const link = document.createElement("a");
      link.href = image;
      link.download = `token-suara-publik-${token}.png`;
      link.click();
    }}><Download className="h-4 w-4" />Unduh Gambar Token</Button>
  </div>;
}