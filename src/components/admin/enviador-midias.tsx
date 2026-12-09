"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const PASTAS = [["site", "Site/institucional"], ["suites", "Suítes"], ["galeria", "Galeria"], ["banners", "Banners"], ["regiao", "Região"], ["videos", "Vídeos"]] as const;
type Linha = { nome: string; progresso: number; erro?: string; ok?: boolean };

async function api(acao: string, init: RequestInit, extra = "") {
  const r = await fetch(`/api/midias/upload?acao=${acao}${extra}`, init);
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(String(j.erro ?? `Falha (${r.status})`));
  return j;
}

// Envio em partes (multipart R2): arquivos grandes (vídeos) sem passar do limite de corpo do Worker.
export function EnviadorMidias() {
  const router = useRouter();
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [enviando, setEnviando] = useState(false);

  async function enviar(form: HTMLFormElement) {
    const fd = new FormData(form);
    const arquivos = (fd.getAll("arquivos") as File[]).filter((f) => f.size > 0);
    if (!arquivos.length) return;
    const meta = { pasta: String(fd.get("pasta")), alt: String(fd.get("alt") ?? ""), categoria: String(fd.get("pasta")), ilustrativa: fd.get("ilustrativa") === "on" };
    setEnviando(true);
    setLinhas(arquivos.map((a) => ({ nome: a.name, progresso: 0 })));
    const marcar = (i: number, l: Partial<Linha>) => setLinhas((x) => x.map((y, j) => (j === i ? { ...y, ...l } : y)));
    for (const [i, arq] of arquivos.entries()) {
      let ini: Record<string, unknown> | undefined;
      try {
        ini = await api("iniciar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...meta, nome: arq.name, tamanho: arq.size, mime: arq.type, titulo: arq.name.replace(/\.[^.]+$/, "") }) });
        const tam = Number(ini.tamanhoParte);
        const partes: { partNumber: number; etag: string }[] = [];
        const total = Math.ceil(arq.size / tam);
        for (let n = 1; n <= total; n++) {
          const corpo = arq.slice((n - 1) * tam, Math.min(arq.size, n * tam));
          const p = await api("parte", { method: "PUT", body: corpo }, `&id=${ini.id}&upload=${encodeURIComponent(String(ini.upload))}&n=${n}`);
          partes.push({ partNumber: Number(p.partNumber), etag: String(p.etag) });
          marcar(i, { progresso: Math.round((n / total) * 100) });
        }
        await api("concluir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: ini.id, upload: ini.upload, partes }) });
        marcar(i, { ok: true, progresso: 100 });
      } catch (e) {
        marcar(i, { erro: e instanceof Error ? e.message : "Falha no envio" });
        if (ini?.id) await api("cancelar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: ini.id, upload: ini.upload }) }).catch(() => {});
      }
    }
    setEnviando(false);
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar(e.currentTarget); }} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm sm:col-span-3"><span className="rotulo block">Arquivos (JPG, PNG, WebP, AVIF, MP4, WebM)</span><input type="file" name="arquivos" multiple accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm" className="campo" required /></label>
        <label className="text-sm"><span className="rotulo block">Pasta</span><select name="pasta" className="campo">{PASTAS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>
        <label className="text-sm"><span className="rotulo block">Texto alternativo (acessibilidade)</span><input name="alt" className="campo" /></label>
        <label className="flex items-end gap-2 text-sm"><input type="checkbox" name="ilustrativa" /> Imagem ilustrativa (não é foto real do local)</label>
      </div>
      <button className="botao" disabled={enviando}>{enviando ? "Enviando…" : "Enviar"}</button>
      {linhas.length > 0 && (
        <ul className="space-y-1 text-sm" aria-live="polite">{linhas.map((l) => (
          <li key={l.nome} className="flex items-center gap-2"><span className="w-48 truncate">{l.nome}</span>
            <span className="h-2 flex-1 overflow-hidden rounded bg-fundo2"><span className="block h-full bg-primaria" style={{ width: `${l.progresso}%` }} /></span>
            <span className={l.erro ? "text-red-600" : "text-suave"}>{l.erro ?? (l.ok ? "concluído" : `${l.progresso}%`)}</span></li>
        ))}</ul>
      )}
    </form>
  );
}
