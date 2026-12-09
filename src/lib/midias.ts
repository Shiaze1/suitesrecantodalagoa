import "server-only";
import { banco, midiaBucket } from "./db";
import { agoraISO, executar, todas, uma } from "./motor/bd";

// Central de mídias no R2 (bucket próprio suites-recanto-da-lagoa-media).
// - Pastas públicas: site/, suites/, galeria/, banners/, regiao/, videos/
// - Pasta privada: documentos-privados/ (comprovantes, fotos de vistoria) — NUNCA servida pela rota pública.
// - Tipo real conferido pelos primeiros bytes (não confia na extensão nem no navegador).
// - Upload em partes (multipart do R2) com autorização temporária: arquivos grandes não ficam
//   inteiros em memória no Worker; cada parte tem no máximo 8 MB.

export const PASTAS_PUBLICAS = ["site", "suites", "galeria", "banners", "regiao", "videos"] as const;
export type Pasta = (typeof PASTAS_PUBLICAS)[number] | "documentos-privados";

export const TIPOS = {
  "image/jpeg": { ext: "jpg", tipo: "imagem", max: 15 * 1024 * 1024 },
  "image/png": { ext: "png", tipo: "imagem", max: 15 * 1024 * 1024 },
  "image/webp": { ext: "webp", tipo: "imagem", max: 15 * 1024 * 1024 },
  "video/mp4": { ext: "mp4", tipo: "video", max: 300 * 1024 * 1024 },
  "application/pdf": { ext: "pdf", tipo: "documento", max: 10 * 1024 * 1024 },
} as const;
export type Mime = keyof typeof TIPOS;
export const TAMANHO_PARTE = 8 * 1024 * 1024;
export const LIMITE_ARMAZENAMENTO = 5 * 1024 * 1024 * 1024; // 5 GB (ajustável; R2 cobra por GB armazenado)

const CHAVE_PUBLICA = /^(site|suites|galeria|banners|regiao|videos)\/[a-z0-9-]+\.(webp|jpg|png|mp4)$/;
const CHAVE_PRIVADA = /^documentos-privados\/[a-z0-9-]+\.(webp|jpg|png|pdf)$/;
export const chavePublicaValida = (c: string) => CHAVE_PUBLICA.test(c);
export const chavePrivadaValida = (c: string) => CHAVE_PRIVADA.test(c);

export function tipoReal(b: Uint8Array): Mime | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const txt = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
  if (txt(0, 4) === "RIFF" && txt(8, 4) === "WEBP") return "image/webp";
  if (txt(4, 4) === "ftyp") return "video/mp4";
  if (txt(0, 5) === "%PDF-") return "application/pdf";
  return null;
}

export function novaChave(pasta: Pasta, base: string, mime: Mime) {
  const limpo = base.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "arquivo";
  return `${pasta}/${limpo}-${Date.now().toString(36)}${crypto.getRandomValues(new Uint8Array(3)).reduce((s, x) => s + x.toString(16).padStart(2, "0"), "")}.${TIPOS[mime].ext}`;
}

export async function usoArmazenamento() {
  return (await uma<{ t: number }>(await banco(), "SELECT COALESCE(SUM(tamanho),0) AS t FROM midias"))?.t ?? 0;
}

// Upload simples (até 15 MB, usado por Server Actions de imagens já reduzidas no navegador).
export async function guardarArquivo(pasta: Pasta, arquivo: File, meta: { titulo?: string; alt?: string; categoria?: string; por: string; ilustrativa?: boolean; registrar?: boolean } ) {
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const mime = tipoReal(bytes);
  if (!mime) throw new Error("Formato não aceito. Use JPG, PNG, WebP, MP4 ou PDF.");
  const info = TIPOS[mime];
  if (pasta !== "documentos-privados" && info.tipo === "documento") throw new Error("PDF só é aceito como documento privado.");
  if (bytes.byteLength > info.max) throw new Error(`Arquivo acima do limite (${Math.round(info.max / 1024 / 1024)} MB).`);
  if ((await usoArmazenamento()) + bytes.byteLength > LIMITE_ARMAZENAMENTO) throw new Error("Limite de armazenamento atingido. Remova mídias sem uso.");
  const chave = novaChave(pasta, arquivo.name.replace(/\.[^.]+$/, ""), mime);
  await (await midiaBucket()).put(chave, bytes, { httpMetadata: { contentType: mime } });
  if (meta.registrar === false || pasta === "documentos-privados") return { chave, id: null as number | null };
  const r = await uma<{ id: number }>(
    await banco(),
    `INSERT INTO midias (chave, tipo, mime, tamanho, titulo, alt, categoria, ilustrativa, criado_em, criado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    chave, info.tipo, mime, bytes.byteLength, meta.titulo ?? "", meta.alt ?? "", meta.categoria ?? pasta, meta.ilustrativa ? 1 : 0, agoraISO(), meta.por,
  );
  return { chave, id: r!.id };
}

export type Midia = {
  id: number; chave: string; tipo: "imagem" | "video"; mime: string; tamanho: number; titulo: string; legenda: string; alt: string; credito: string;
  categoria: string; ilustrativa: boolean; galeria: boolean; ordem: number; posterMidiaId: number | null; criadoEm: string;
};

export const mapearMidia = (r: Record<string, unknown>): Midia => ({
  id: Number(r.id), chave: String(r.chave), tipo: r.tipo as Midia["tipo"], mime: String(r.mime), tamanho: Number(r.tamanho), titulo: String(r.titulo), legenda: String(r.legenda),
  alt: String(r.alt), credito: String(r.credito), categoria: String(r.categoria), ilustrativa: !!r.ilustrativa, galeria: !!r.galeria, ordem: Number(r.ordem),
  posterMidiaId: r.poster_midia_id == null ? null : Number(r.poster_midia_id), criadoEm: String(r.criado_em),
});

export async function listarMidias(f: { busca?: string; categoria?: string; tipo?: string; ids?: number[]; galeria?: boolean } = {}) {
  const onde = ["status = 'pronta'"];
  const args: (string | number)[] = [];
  if (f.busca) {
    onde.push("(titulo LIKE ? OR legenda LIKE ? OR alt LIKE ? OR chave LIKE ?)");
    args.push(...Array(4).fill(`%${f.busca}%`));
  }
  if (f.categoria) { onde.push("categoria = ?"); args.push(f.categoria); }
  if (f.tipo) { onde.push("tipo = ?"); args.push(f.tipo); }
  if (f.galeria) onde.push("galeria = 1");
  if (f.ids) {
    if (!f.ids.length) return [];
    onde.push(`id IN (${f.ids.map(() => "?").join(",")})`);
    args.push(...f.ids);
  }
  return (await todas(await banco(), `SELECT * FROM midias WHERE ${onde.join(" AND ")} ORDER BY ordem, id DESC LIMIT 500`, ...args)).map(mapearMidia);
}

// Onde a mídia está sendo usada (impede exclusão de mídia vinculada a conteúdo ativo).
export async function usosDaMidia(id: number, aparenciaJson: string) {
  const db = await banco();
  const usos: string[] = [];
  const suites = await todas<{ nome: string }>(db, "SELECT s.nome FROM suites_midias sm JOIN suites s ON s.id = sm.suite_id WHERE sm.midia_id = ? UNION SELECT nome FROM suites WHERE capa_midia_id = ?", id, id);
  usos.push(...suites.map((s) => `Suíte ${s.nome}`));
  if ((await uma(db, "SELECT 1 FROM pontos_regiao WHERE midia_id = ?", id))) usos.push("Ponto da região");
  if ((await uma(db, "SELECT 1 FROM midias WHERE poster_midia_id = ?", id))) usos.push("Capa de vídeo");
  if (new RegExp(`(?<![0-9])${id}(?![0-9])`).test(aparenciaJson)) usos.push("Aparência do site (rascunho ou publicada)");
  return usos;
}

export async function excluirMidia(id: number) {
  const db = await banco();
  const m = await uma<{ chave: string }>(db, "SELECT chave FROM midias WHERE id = ?", id);
  if (!m) return;
  await executar(db, "DELETE FROM midias WHERE id = ?", id);
  await (await midiaBucket()).delete(m.chave).catch((e) => console.error("[midias] não apagou", m.chave, e));
}

export const urlMidia = (chave: string | null | undefined) => (chave ? `/midia/${chave}` : "");
