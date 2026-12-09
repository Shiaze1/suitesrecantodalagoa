import { auditar } from "@/lib/auditoria";
import { usuarioDaSessao } from "@/lib/auth";
import { banco, midiaBucket } from "@/lib/db";
import { LIMITE_ARMAZENAMENTO, novaChave, PASTAS_PUBLICAS, TAMANHO_PARTE, TIPOS, tipoReal, usoArmazenamento, type Mime, type Pasta } from "@/lib/midias";
import { agoraISO, executar, uma } from "@/lib/motor/bd";

// Upload em partes para o R2 (vídeos e fotos grandes), sem carregar o arquivo inteiro no Worker.
//  POST ?acao=iniciar   { nome, tamanho, mime, pasta, titulo?, alt?, categoria?, ilustrativa? }
//  PUT  ?acao=parte&id=&upload=&n=   corpo = bytes da parte (≤ 8 MB; a 1ª parte tem o tipo conferido)
//  POST ?acao=concluir  { id, upload, partes: [{ partNumber, etag }] }
//  POST ?acao=cancelar  { id, upload }
// Exige sessão da equipe com permissão "site". Mesma origem (cookie SameSite) + conferência de Origin.

const erro = (msg: string, status = 400) => Response.json({ erro: msg }, { status });

async function autorizar(req: Request) {
  const origem = req.headers.get("origin");
  if (origem && new URL(origem).host !== new URL(req.url).host) return null;
  const u = await usuarioDaSessao();
  return u && u.permissoes.includes("site") ? u : null;
}

async function linhaEnviando(id: number) {
  return uma<{ chave: string; mime: string; tamanho: number }>(await banco(), "SELECT chave, mime, tamanho FROM midias WHERE id = ? AND status = 'enviando'", id);
}

export async function POST(req: Request) {
  const u = await autorizar(req);
  if (!u) return erro("Sem permissão.", 403);
  const acao = new URL(req.url).searchParams.get("acao");
  const corpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const db = await banco();
  const bucket = await midiaBucket();

  if (acao === "iniciar") {
    const mime = String(corpo.mime) as Mime;
    const info = TIPOS[mime];
    const tamanho = Number(corpo.tamanho);
    const pasta = String(corpo.pasta) as Pasta;
    if (!info || info.tipo === "documento") return erro("Formato não aceito. Use JPG, PNG, WebP ou MP4.");
    if (!(PASTAS_PUBLICAS as readonly string[]).includes(pasta)) return erro("Pasta inválida.");
    if (!Number.isInteger(tamanho) || tamanho <= 0 || tamanho > info.max) return erro(`Arquivo acima do limite (${Math.round(info.max / 1048576)} MB).`);
    if ((await usoArmazenamento()) + tamanho > LIMITE_ARMAZENAMENTO) return erro("Limite de armazenamento atingido. Remova mídias sem uso.");
    const chave = novaChave(pasta, String(corpo.nome ?? "arquivo").replace(/\.[^.]+$/, ""), mime);
    const mp = await bucket.createMultipartUpload(chave, { httpMetadata: { contentType: mime } });
    const r = await uma<{ id: number }>(
      db,
      "INSERT INTO midias (chave, tipo, mime, tamanho, titulo, alt, categoria, ilustrativa, status, criado_em, criado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'enviando', ?, ?) RETURNING id",
      chave, info.tipo, mime, tamanho, String(corpo.titulo ?? "").slice(0, 120), String(corpo.alt ?? "").slice(0, 200), String(corpo.categoria ?? pasta).slice(0, 40), corpo.ilustrativa ? 1 : 0, agoraISO(), u.nome,
    );
    return Response.json({ id: r!.id, chave, upload: mp.uploadId, tamanhoParte: TAMANHO_PARTE });
  }

  const id = Number(corpo.id);
  const upload = String(corpo.upload ?? "");
  const linha = await linhaEnviando(id);
  if (!linha || !upload) return erro("Envio não encontrado.", 404);
  const mp = bucket.resumeMultipartUpload(linha.chave, upload);

  if (acao === "concluir") {
    const partes = Array.isArray(corpo.partes) ? (corpo.partes as { partNumber: number; etag: string }[]) : [];
    if (!partes.length || partes.some((p) => !Number.isInteger(p.partNumber) || typeof p.etag !== "string")) return erro("Partes inválidas.");
    const obj = await mp.complete(partes.sort((a, b) => a.partNumber - b.partNumber));
    if (obj.size !== linha.tamanho || obj.size > (TIPOS[linha.mime as Mime]?.max ?? 0)) {
      await bucket.delete(linha.chave);
      await executar(db, "DELETE FROM midias WHERE id = ?", id);
      return erro("Tamanho final diferente do informado; envio descartado.");
    }
    await executar(db, "UPDATE midias SET status = 'pronta' WHERE id = ?", id);
    await auditar({ tipo: "usuario", id: u.id, nome: u.nome }, "midia.enviada", linha.chave);
    return Response.json({ ok: true, id, chave: linha.chave });
  }
  if (acao === "cancelar") {
    await mp.abort().catch(() => {});
    await executar(db, "DELETE FROM midias WHERE id = ?", id);
    return Response.json({ ok: true });
  }
  return erro("Ação inválida.");
}

export async function PUT(req: Request) {
  const u = await autorizar(req);
  if (!u) return erro("Sem permissão.", 403);
  const q = new URL(req.url).searchParams;
  const id = Number(q.get("id"));
  const n = Number(q.get("n"));
  const upload = q.get("upload") ?? "";
  const linha = await linhaEnviando(id);
  if (!linha || !upload || !Number.isInteger(n) || n < 1 || n > 10000) return erro("Envio não encontrado.", 404);
  const tam = Number(req.headers.get("content-length") ?? 0);
  if (tam > TAMANHO_PARTE) return erro("Parte grande demais.");
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > TAMANHO_PARTE) return erro("Parte inválida.");
  const bucket = await midiaBucket();
  const mp = bucket.resumeMultipartUpload(linha.chave, upload);
  if (n === 1 && tipoReal(bytes) !== linha.mime) {
    await mp.abort().catch(() => {});
    await executar(await banco(), "DELETE FROM midias WHERE id = ?", id);
    return erro("O conteúdo do arquivo não corresponde ao formato informado.");
  }
  const parte = await mp.uploadPart(n, bytes);
  return Response.json({ partNumber: parte.partNumber, etag: parte.etag });
}
