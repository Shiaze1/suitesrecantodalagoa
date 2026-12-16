"use server";

import { mesclarAparencia, SECOES, type Aparencia, type ConfigSecao, type IdSecao } from "@/lib/aparencia";
import { lerEstadoAparencia, POLITICAS } from "@/lib/dados-site";
import { banco, obterConfigSite } from "@/lib/db";
import { configSitePadrao, type ConfigSite } from "@/lib/hospedagem/config";
import { excluirMidia, usosDaMidia } from "@/lib/midias";
import { agoraISO, executar, gravarConfigBruta, lerConfigBruta, lote, todas, uma } from "@/lib/motor/bd";
import { TEMAS, temaPorId, tokensComPersonalizacao, type IdTema } from "@/lib/temas";
import { alterar, int, marcado, nomeDe, num, recusar, txt, type Estado } from "./base";

const urlHttps = (v: string) => {
  if (!v) return "";
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.toString() : recusar(`Use um endereço https: ${v}`);
  } catch {
    return recusar(`Endereço inválido: ${v}`);
  }
};
const ids = (v: string) => [...new Set(v.split(/[\s,;]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 30);

async function midiasExistem(lista: number[], tipo?: "imagem" | "video") {
  if (!lista.length) return;
  const r = await todas<{ id: number }>(await banco(), `SELECT id FROM midias WHERE status = 'pronta' ${tipo ? "AND tipo = ?" : ""} AND id IN (${lista.map(() => "?").join(",")})`, ...(tipo ? [tipo] : []), ...lista);
  const ok = new Set(r.map((x) => x.id));
  const faltam = lista.filter((i) => !ok.has(i));
  if (faltam.length) recusar(`Mídia(s) inexistente(s) ou de tipo errado: ${faltam.map((i) => `#${i}`).join(", ")}`);
}

// ------------------------------------------------------------------ dados do estabelecimento

export async function salvarConfigSite(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "site.config", async (ctx) => {
    const antes = await obterConfigSite();
    const t = (k: keyof ConfigSite, max = 300) => txt(fd, k, max);
    const email = t("email", 120);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) recusar("E-mail inválido.");
    const zap = t("whatsapp", 20).replace(/\D/g, "");
    if (zap && (zap.length < 12 || zap.length > 13)) recusar("WhatsApp com DDI e DDD, ex.: 5548999999999.");
    const lat = num(fd, "latitude"), lon = num(fd, "longitude");
    if ((lat != null && !(lat >= -90 && lat <= 90)) || (lon != null && !(lon >= -180 && lon <= 180))) recusar("Coordenadas inválidas.");
    const ga = t("googleAnalyticsId", 30), pixel = t("metaPixelId", 30);
    if (ga && !/^G-[A-Z0-9]{4,20}$/.test(ga)) recusar("ID do Google Analytics deve ser G-XXXX.");
    if (pixel && !/^\d{6,20}$/.test(pixel)) recusar("ID do Meta Pixel deve conter apenas números.");
    const novo: ConfigSite = {
      ...configSitePadrao, ...antes,
      nome: t("nome", 120) || configSitePadrao.nome, nomeCurto: t("nomeCurto", 40) || configSitePadrao.nomeCurto, slogan: t("slogan", 160),
      razaoSocial: t("razaoSocial", 160), cnpj: t("cnpj", 20).replace(/\D/g, ""), cadastur: t("cadastur", 40),
      telefone: t("telefone", 20).replace(/\D/g, ""), whatsapp: zap, email,
      endereco: t("endereco", 200), cidade: t("cidade", 80), uf: t("uf", 2).toUpperCase(), cep: t("cep", 9).replace(/\D/g, ""),
      latitude: lat, longitude: lon, ocultarCoordenadas: marcado(fd, "ocultarCoordenadas"),
      orientacoesChegada: t("orientacoesChegada", 2000), estacionamento: t("estacionamento", 500), instrucoesEspeciais: t("instrucoesEspeciais", 2000), horarioAtendimento: t("horarioAtendimento", 200),
      instagram: urlHttps(t("instagram")), facebook: urlHttps(t("facebook")), tiktok: urlHttps(t("tiktok")), youtube: urlHttps(t("youtube")),
      mensagemWhatsApp: t("mensagemWhatsApp", 300), whatsappFlutuante: marcado(fd, "whatsappFlutuante"),
      encarregadoDados: t("encarregadoDados", 200), googleAnalyticsId: ga, metaPixelId: pixel, searchConsole: t("searchConsole", 100).replace(/[^A-Za-z0-9_-]/g, ""),
      publicado: antes.publicado,
    };
    if (novo.cnpj && novo.cnpj.length !== 14) recusar("CNPJ deve ter 14 dígitos.");
    await gravarConfigBruta(await banco(), "site", novo, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    ctx.antes = antes;
    ctx.depois = novo;
    return "Dados salvos.";
  });
}

export async function publicarSite(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "site.publicacao", async (ctx) => {
    const atual = await obterConfigSite();
    const publicar = fd.get("publicar") === "1";
    await gravarConfigBruta(await banco(), "site", { ...atual, publicado: publicar }, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    ctx.depois = { publicado: publicar };
    return publicar ? "Site publicado: liberado para buscadores e sem o aviso de preparação." : "Site voltou ao modo de preparação (não indexado).";
  });
}

// ------------------------------------------------------------------ aparência (rascunho → publicação)

async function gravarAparencia(estado: { publicada: Aparencia; rascunho: Aparencia; publicadaEm: string | null }, autor: { id: number; nome: string }) {
  await gravarConfigBruta(await banco(), "aparencia", estado, autor);
}

export async function salvarRascunhoAparencia(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "aparencia.rascunho", async (ctx) => {
    const e = await lerEstadoAparencia();
    const tema = txt(fd, "tema") as IdTema;
    if (!TEMAS.some((x) => x.id === tema)) recusar("Tema inválido.");
    const cor = (k: string) => (/^#[0-9a-f]{6}$/i.test(txt(fd, k, 7)) && !marcado(fd, `${k}_limpar`) ? txt(fd, k, 7) : undefined);
    const cores = { primaria: cor("cor_primaria"), primariaForte: cor("cor_forte"), destaque: cor("cor_destaque") };
    const heroMidias = ids(txt(fd, "hero_midias"));
    const um = (k: string) => int(fd, k) || null;
    const hero = {
      tipo: (["gradiente", "imagem", "carrossel", "video"].includes(txt(fd, "hero_tipo")) ? txt(fd, "hero_tipo") : "gradiente") as Aparencia["hero"]["tipo"],
      midias: heroMidias, midiaMobile: um("hero_mobile"), video: um("hero_video"), poster: um("hero_poster"),
      transicaoSeg: Math.min(20, Math.max(3, int(fd, "hero_transicao", 7))), escurecimento: Math.min(80, Math.max(0, int(fd, "hero_escurecimento", 45))), desfoque: Math.min(8, Math.max(0, int(fd, "hero_desfoque", 0))),
      posicao: (["center", "top", "bottom"].includes(txt(fd, "hero_posicao")) ? txt(fd, "hero_posicao") : "center") as Aparencia["hero"]["posicao"],
      altura: (["media", "alta", "tela"].includes(txt(fd, "hero_altura")) ? txt(fd, "hero_altura") : "alta") as Aparencia["hero"]["altura"],
      titulo: txt(fd, "hero_titulo", 120), subtitulo: txt(fd, "hero_subtitulo", 300), botaoPrincipal: txt(fd, "hero_botao1", 40) || "Consultar disponibilidade", botaoSecundario: txt(fd, "hero_botao2", 40),
    };
    if (hero.tipo === "imagem" || hero.tipo === "carrossel") await midiasExistem(hero.midias, "imagem");
    if ((hero.tipo === "imagem" || hero.tipo === "carrossel") && !hero.midias.length) recusar("Escolha ao menos uma imagem para o topo.");
    if (hero.tipo === "video") {
      if (!hero.video) recusar("Informe o vídeo do topo.");
      await midiasExistem([hero.video!], "video");
      if (hero.poster) await midiasExistem([hero.poster], "imagem");
    }
    if (hero.midiaMobile) await midiasExistem([hero.midiaMobile], "imagem");
    const secoes: ConfigSecao[] = (Object.keys(SECOES) as IdSecao[])
      .map((id) => ({ id, ativo: marcado(fd, `s_${id}_ativo`), titulo: txt(fd, `s_${id}_titulo`, 100), descricao: txt(fd, `s_${id}_descricao`, 300), espaco: (["compacto", "normal", "amplo"].includes(txt(fd, `s_${id}_espaco`)) ? txt(fd, `s_${id}_espaco`) : "normal") as ConfigSecao["espaco"], ordem: int(fd, `s_${id}_ordem`) }))
      .sort((a, b) => a.ordem - b.ordem)
      .map(({ ordem: _o, ...s }) => s);
    const sobreMidias = ids(txt(fd, "sobre_midias"));
    await midiasExistem(sobreMidias, "imagem");
    const posts = txt(fd, "instagram_posts", 4000).split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p[0]).slice(0, 12).map(([m, link, legenda]) => {
      const midia = Number(m.replace("#", ""));
      if (!link || !/^https:\/\/(www\.)?instagram\.com\//.test(link)) recusar(`Link de publicação do Instagram inválido: ${link ?? "(vazio)"}`);
      return { midia, link, legenda: (legenda ?? "").slice(0, 200) };
    });
    await midiasExistem(posts.map((p) => p.midia), "imagem");
    const hex = (k: string, padrao: string) => (/^#[0-9a-f]{6}$/i.test(txt(fd, k, 7)) ? txt(fd, k, 7).toLowerCase() : padrao);
    const link = (v: string) => (v.startsWith("/") && !v.startsWith("//") ? v : /^https:\/\//.test(v) ? urlHttps(v) : recusar(`Link inválido: ${v || "(vazio)"}. Use /pagina ou https://...`));
    const menu = txt(fd, "marca_menu", 2000).split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p[0]).slice(0, 10)
      .map(([rotulo, href]) => ({ rotulo: rotulo.slice(0, 30), href: link(href ?? "") }));
    const marca = {
      ativo: marcado(fd, "marca_ativo"), emTodas: marcado(fd, "marca_em_todas"),
      nome: txt(fd, "marca_nome", 80), subtitulo: txt(fd, "marca_subtitulo", 80), logo: um("marca_logo"),
      menu, botao: txt(fd, "marca_botao", 30), botaoLink: link(txt(fd, "marca_botao_link", 300) || "/disponibilidade"),
      faixaAtiva: marcado(fd, "marca_faixa_ativa"), faixaDestaque: txt(fd, "marca_faixa_destaque", 80), faixaTexto: txt(fd, "marca_faixa_texto", 300),
      selo: txt(fd, "marca_selo", 60), titulo: txt(fd, "marca_titulo", 120), texto: txt(fd, "marca_texto", 300),
      destaques: txt(fd, "marca_destaques", 600).split("\n").map((l) => l.trim().slice(0, 50)).filter(Boolean).slice(0, 5),
      fotos: ids(txt(fd, "marca_fotos")).slice(0, 8), mostrarSuites: marcado(fd, "marca_mostrar_suites"),
      corCabecalho: hex("marca_cor_cabecalho", "#06241f"), corFaixa: hex("marca_cor_faixa", "#000b0c"), corDestaque: hex("marca_cor_destaque", "#ecb44c"),
    };
    await midiasExistem([...(marca.logo ? [marca.logo] : []), ...marca.fotos], "imagem");
    const fT = txt(fd, "fonte_titulo"), fX = txt(fd, "fonte_texto");
    const rascunho: Aparencia = mesclarAparencia({
      tema, cores, hero, secoes, marca,
      fonteTitulo: (["playfair", "cormorant"].includes(fT) ? fT : "tema") as Aparencia["fonteTitulo"],
      fonteTexto: (["inter", "manrope"].includes(fX) ? fX : "tema") as Aparencia["fonteTexto"],
      cabecalhoTransparente: marcado(fd, "cabecalho_transparente"),
      fundoAnimado: marcado(fd, "fundo_animado"),
      sobre: { titulo: txt(fd, "sobre_titulo", 100), texto: txt(fd, "sobre_texto", 5000), midias: sobreMidias, proprietarios: txt(fd, "sobre_proprietarios", 1000) },
      cta: { titulo: txt(fd, "cta_titulo", 120), texto: txt(fd, "cta_texto", 300), botao: txt(fd, "cta_botao", 40) || "Consultar disponibilidade" },
      rodapeTexto: txt(fd, "rodape_texto", 500),
      instagramPosts: posts,
    });
    await gravarAparencia({ ...e, rascunho }, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    const { avisos } = tokensComPersonalizacao(temaPorId(tema), cores);
    return ["Rascunho salvo. Use “Ver prévia” para conferir antes de publicar.", ...avisos].join(" ");
  });
}

export async function publicarAparencia(_: Estado, _fd: FormData): Promise<Estado> {
  return alterar("site", "aparencia.publicar", async (ctx) => {
    const e = await lerEstadoAparencia();
    ctx.antes = { tema: e.publicada.tema };
    await gravarAparencia({ publicada: e.rascunho, rascunho: e.rascunho, publicadaEm: agoraISO() }, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    ctx.depois = { tema: e.rascunho.tema };
    return "Aparência publicada.";
  });
}

export async function descartarRascunhoAparencia(_: Estado, _fd: FormData): Promise<Estado> {
  return alterar("site", "aparencia.descartar", async (ctx) => {
    const e = await lerEstadoAparencia();
    await gravarAparencia({ ...e, rascunho: e.publicada }, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    return "Rascunho descartado (igual à versão publicada).";
  });
}

// Restaura uma versão do histórico COMO RASCUNHO (nunca publica direto).
export async function restaurarAparencia(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "aparencia.restaurar", async (ctx) => {
    const h = await uma<{ valor: string; em: string }>(await banco(), "SELECT valor, em FROM config_historico WHERE id = ? AND chave = 'aparencia'", Number(fd.get("id")));
    if (!h) recusar("Versão não encontrada.");
    const v = JSON.parse(h!.valor) as { publicada?: Partial<Aparencia> };
    const e = await lerEstadoAparencia();
    await gravarAparencia({ ...e, rascunho: mesclarAparencia(v.publicada) }, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    ctx.alvo = `historico ${fd.get("id")}`;
    return `Versão publicada em ${h!.em} carregada no rascunho. Confira a prévia e publique.`;
  });
}

// ------------------------------------------------------------------ mídias

export async function atualizarMidia(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "midia.atualizar", async (ctx) => {
    const id = Number(fd.get("id"));
    const poster = int(fd, "poster") || null;
    if (poster) await midiasExistem([poster], "imagem");
    await executar(await banco(), "UPDATE midias SET titulo = ?, legenda = ?, alt = ?, credito = ?, categoria = ?, ilustrativa = ?, galeria = ?, ordem = ?, poster_midia_id = ? WHERE id = ?",
      txt(fd, "titulo", 120), txt(fd, "legenda", 300), txt(fd, "alt", 200), txt(fd, "credito", 120), txt(fd, "categoria", 40) || "geral", marcado(fd, "ilustrativa") ? 1 : 0, marcado(fd, "galeria") ? 1 : 0, int(fd, "ordem"), poster, id);
    ctx.alvo = `midia ${id}`;
    return "Mídia atualizada.";
  });
}

export async function apagarMidia(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "midia.excluir", async (ctx) => {
    const id = Number(fd.get("id"));
    const ap = await lerConfigBruta(await banco(), "aparencia");
    const usos = await usosDaMidia(id, JSON.stringify(ap ?? {}));
    if (usos.length) recusar(`Mídia em uso: ${usos.join(", ")}. Remova os vínculos antes de excluir.`);
    await excluirMidia(id);
    ctx.alvo = `midia ${id}`;
    return "Mídia excluída.";
  });
}

// ------------------------------------------------------------------ conteúdo

export async function salvarDepoimento(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "depoimento.salvar", async (ctx) => {
    const id = Number(fd.get("id") || 0);
    const nome = txt(fd, "nome", 80), texto = txt(fd, "texto", 1500);
    if (!nome || !texto) recusar("Informe nome e texto.");
    const autorizado = marcado(fd, "autorizado");
    const publico = marcado(fd, "publico");
    if (publico && !autorizado) recusar("Só publique depoimentos reais com autorização registrada do hóspede.");
    const nota = int(fd, "nota") || null;
    if (nota != null && (nota < 1 || nota > 5)) recusar("Nota de 1 a 5.");
    const v = [nome, txt(fd, "origem", 80), texto, nota, txt(fd, "data", 10) || null, autorizado ? 1 : 0, publico ? 1 : 0, int(fd, "ordem")];
    const db = await banco();
    if (id) await executar(db, "UPDATE depoimentos SET nome = ?, origem = ?, texto = ?, nota = ?, data = ?, autorizado = ?, publico = ?, ordem = ? WHERE id = ?", ...v, id);
    else await executar(db, "INSERT INTO depoimentos (nome, origem, texto, nota, data, autorizado, publico, ordem, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", ...v, agoraISO());
    ctx.alvo = `depoimento ${nome}`;
    return "Depoimento salvo.";
  });
}

export async function excluirDepoimento(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "depoimento.excluir", async (ctx) => {
    await executar(await banco(), "DELETE FROM depoimentos WHERE id = ?", Number(fd.get("id")));
    ctx.alvo = `depoimento ${fd.get("id")}`;
    return "Depoimento excluído.";
  });
}

export async function salvarPonto(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "regiao.salvar", async (ctx) => {
    const id = Number(fd.get("id") || 0);
    const nome = txt(fd, "nome", 100);
    if (!nome) recusar("Informe o nome.");
    const verificado = marcado(fd, "verificado");
    if (marcado(fd, "publico") && !verificado) recusar("Confirme as informações (distância, tempo, link) antes de publicar.");
    const midia = int(fd, "midia_id") || null;
    if (midia) await midiasExistem([midia], "imagem");
    const v = [nome, txt(fd, "tipo", 30) || "turismo", txt(fd, "descricao", 1000), num(fd, "distancia_km"), int(fd, "tempo_min") || null, urlHttps(txt(fd, "link")) || null, midia, verificado ? 1 : 0, marcado(fd, "publico") ? 1 : 0, int(fd, "ordem")];
    const db = await banco();
    if (id) await executar(db, "UPDATE pontos_regiao SET nome = ?, tipo = ?, descricao = ?, distancia_km = ?, tempo_min = ?, link = ?, midia_id = ?, verificado = ?, publico = ?, ordem = ? WHERE id = ?", ...v, id);
    else await executar(db, "INSERT INTO pontos_regiao (nome, tipo, descricao, distancia_km, tempo_min, link, midia_id, verificado, publico, ordem, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ...v, agoraISO());
    ctx.alvo = `ponto ${nome}`;
    return "Ponto salvo.";
  });
}

export async function excluirPonto(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "regiao.excluir", async (ctx) => {
    await executar(await banco(), "DELETE FROM pontos_regiao WHERE id = ?", Number(fd.get("id")));
    ctx.alvo = `ponto ${fd.get("id")}`;
    return "Ponto excluído.";
  });
}

export async function salvarFaq(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "faq.salvar", async (ctx) => {
    const p = fd.getAll("pergunta").map(String), r = fd.getAll("resposta").map(String);
    const itens = p.map((pergunta, i) => ({ pergunta: pergunta.trim().slice(0, 200), resposta: (r[i] ?? "").trim().slice(0, 2000) })).filter((x) => x.pergunta && x.resposta).slice(0, 40);
    await gravarConfigBruta(await banco(), "faq", itens, { id: ctx.usuario.id, nome: nomeDe(ctx.usuario) });
    return `${itens.length} pergunta(s) salva(s).`;
  });
}

// ------------------------------------------------------------------ políticas versionadas

export async function salvarPolitica(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "politica.rascunho", async (ctx) => {
    const slug = txt(fd, "slug", 30);
    if (!(slug in POLITICAS)) recusar("Política inválida.");
    const titulo = txt(fd, "titulo", 120) || POLITICAS[slug as keyof typeof POLITICAS];
    const conteudo = txt(fd, "conteudo", 30000);
    if (conteudo.length < 20) recusar("Escreva o texto da política.");
    const db = await banco();
    const rasc = await uma<{ id: number }>(db, "SELECT id FROM politicas_versoes WHERE slug = ? AND status = 'rascunho'", slug);
    if (rasc) await executar(db, "UPDATE politicas_versoes SET titulo = ?, conteudo = ?, criado_em = ? WHERE id = ?", titulo, conteudo, agoraISO(), rasc.id);
    else {
      const v = (await uma<{ v: number }>(db, "SELECT COALESCE(MAX(versao), 0) + 1 AS v FROM politicas_versoes WHERE slug = ?", slug))!.v;
      await executar(db, "INSERT INTO politicas_versoes (slug, versao, titulo, conteudo, status, criado_em) VALUES (?, ?, ?, ?, 'rascunho', ?)", slug, v, titulo, conteudo, agoraISO());
    }
    ctx.alvo = `politica ${slug}`;
    return "Rascunho salvo. Publique para valer nas novas reservas.";
  });
}

// Publicar substitui a anterior; reservas já feitas guardam a versão aceita (snapshot).
export async function publicarPolitica(_: Estado, fd: FormData): Promise<Estado> {
  return alterar("site", "politica.publicar", async (ctx) => {
    const slug = txt(fd, "slug", 30);
    const db = await banco();
    const rasc = await uma<{ id: number; versao: number }>(db, "SELECT id, versao FROM politicas_versoes WHERE slug = ? AND status = 'rascunho'", slug);
    if (!rasc) recusar("Não há rascunho para publicar.");
    const agora = agoraISO();
    await lote(db, [
      ["UPDATE politicas_versoes SET status = 'substituida' WHERE slug = ? AND status = 'publicada'", slug],
      ["UPDATE politicas_versoes SET status = 'publicada', publicada_em = ?, aprovada_por = ? WHERE id = ?", agora, nomeDe(ctx.usuario), rasc!.id],
    ]);
    ctx.alvo = `politica ${slug} v${rasc!.versao}`;
    return `Versão ${rasc!.versao} publicada.`;
  });
}
