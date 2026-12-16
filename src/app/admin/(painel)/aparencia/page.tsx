import { descartarRascunhoAparencia, publicarAparencia, restaurarAparencia, salvarRascunhoAparencia } from "@/app/admin/acoes-site";
import { FormAdmin } from "@/components/admin/form-admin";
import { Aviso, Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Interruptor } from "@/components/admin/ui";
import { SECOES } from "@/lib/aparencia";
import { exigirPermissao } from "@/lib/auth";
import { lerEstadoAparencia } from "@/lib/dados-site";
import { banco, todas } from "@/lib/db";
import { formatarDataHora } from "@/lib/format";
import { contraste, TEMAS, temaPorId, tokensComPersonalizacao } from "@/lib/temas";

export const metadata = { title: "Aparência" };

export default async function AparenciaPagina() {
  await exigirPermissao("site");
  const e = await lerEstadoAparencia();
  const r = e.rascunho;
  const m = r.marca;
  const alterado = JSON.stringify(e.rascunho) !== JSON.stringify(e.publicada);
  const historico = await todas<{ id: number; em: string; usuario_nome: string | null }>(await banco(), "SELECT id, em, usuario_nome FROM config_historico WHERE chave = 'aparencia' ORDER BY id DESC LIMIT 20");
  const { tokens, avisos } = tokensComPersonalizacao(temaPorId(r.tema), r.cores);
  const ctTexto = contraste(tokens.texto, tokens.fundo);
  return (
    <div className="max-w-5xl space-y-5">
      <Cabecalho titulo="Aparência do site" descricao="Edite o rascunho, confira a prévia (só você vê) e publique. Nenhuma alteração vai ao ar antes de publicar.">
        <a className="botao-sec" href="/admin/aparencia/previa">Ver prévia</a>
        <a className="botao-sec" href="/admin/aparencia/previa?sair=1">Sair da prévia</a>
      </Cabecalho>
      <Bloco titulo="Publicação">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {alterado ? <Etiqueta cor="ambar">Rascunho com alterações não publicadas</Etiqueta> : <Etiqueta cor="verde">Rascunho igual ao publicado</Etiqueta>}
          {e.publicadaEm && <span className="text-suave">Última publicação: {formatarDataHora(e.publicadaEm)}</span>}
          {alterado && <FormAdmin acao={publicarAparencia} botao="Publicar rascunho" confirmarTexto="Publicar a nova aparência para todos os visitantes?"><span /></FormAdmin>}
          {alterado && <FormAdmin acao={descartarRascunhoAparencia} botao="Descartar rascunho" perigo><span /></FormAdmin>}
        </div>
        {(avisos.length > 0 || ctTexto < 4.5) && <Aviso tipo="alerta" ><ul className="list-disc pl-5">{avisos.map((a) => <li key={a}>{a}</li>)}{ctTexto < 4.5 && <li>Contraste do texto com o fundo abaixo de 4,5:1.</li>}</ul></Aviso>}
      </Bloco>

      <FormAdmin acao={salvarRascunhoAparencia} className="space-y-5" botao="Salvar rascunho">
        <Bloco titulo="Cabeçalho, faixa e topo da página inicial">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2"><Interruptor nome="marca_ativo" rotulo="Usar este layout na página inicial" marcado={m.ativo} dica="Desmarcado, a página inicial volta ao topo clássico (bloco “Topo (hero)” abaixo)." /></div>
            <div className="sm:col-span-2"><Interruptor nome="marca_em_todas" rotulo="Usar este cabeçalho em todas as páginas" marcado={m.emTodas} /></div>
            <Campo rotulo="Nome no cabeçalho" className="sm:col-span-2"><input name="marca_nome" defaultValue={m.nome} className="campo" /></Campo>
            <Campo rotulo="Linha abaixo do nome" className="sm:col-span-2"><input name="marca_subtitulo" defaultValue={m.subtitulo} className="campo" /></Campo>
            <Campo rotulo="Logo (ID da mídia)" dica="Vazio = sem logo. Envie o PNG sem fundo em Mídias e informe o número aqui."><input name="marca_logo" defaultValue={m.logo ?? ""} className="campo" /></Campo>
            <Campo rotulo="Texto do botão"><input name="marca_botao" defaultValue={m.botao} className="campo" /></Campo>
            <Campo rotulo="Link do botão" className="sm:col-span-2"><input name="marca_botao_link" defaultValue={m.botaoLink} className="campo" /></Campo>
            <Campo rotulo="Menu" className="sm:col-span-4" dica="Uma linha por item: Nome | /link (ou https://...). Até 10 itens."><textarea name="marca_menu" rows={6} defaultValue={m.menu.map((l) => `${l.rotulo} | ${l.href}`).join("\n")} className="campo font-mono text-sm" /></Campo>
            <div className="sm:col-span-4"><Interruptor nome="marca_faixa_ativa" rotulo="Mostrar a faixa de aviso abaixo do cabeçalho" marcado={m.faixaAtiva} /></div>
            <Campo rotulo="Faixa: texto em destaque"><input name="marca_faixa_destaque" defaultValue={m.faixaDestaque} className="campo" /></Campo>
            <Campo rotulo="Faixa: texto" className="sm:col-span-3"><input name="marca_faixa_texto" defaultValue={m.faixaTexto} className="campo" /></Campo>
            <Campo rotulo="Etiqueta acima do título"><input name="marca_selo" defaultValue={m.selo} className="campo" /></Campo>
            <Campo rotulo="Título do topo" className="sm:col-span-3"><input name="marca_titulo" defaultValue={m.titulo} className="campo" /></Campo>
            <Campo rotulo="Texto do topo" className="sm:col-span-4"><input name="marca_texto" defaultValue={m.texto} className="campo" /></Campo>
            <Campo rotulo="Destaques (com ✓)" className="sm:col-span-2" dica="Um por linha, até 5. Escreva só o que for verdade."><textarea name="marca_destaques" rows={4} defaultValue={m.destaques.join("\n")} className="campo" /></Campo>
            <Campo rotulo="Fotos de fundo (IDs das mídias)" className="sm:col-span-2" dica="Separadas por vírgula. Mais de uma = troca automática a cada 7 s. Vazio = foto atual."><input name="marca_fotos" defaultValue={m.fotos.join(",")} className="campo" /></Campo>
            <div className="sm:col-span-4"><Interruptor nome="marca_mostrar_suites" rotulo="Mostrar o quadro “Nossas suítes” ao lado do título" marcado={m.mostrarSuites} /></div>
            <Campo rotulo="Cor do cabeçalho"><input type="color" name="marca_cor_cabecalho" defaultValue={m.corCabecalho} className="h-10 w-full" /></Campo>
            <Campo rotulo="Cor da faixa"><input type="color" name="marca_cor_faixa" defaultValue={m.corFaixa} className="h-10 w-full" /></Campo>
            <Campo rotulo="Cor de destaque (botão e detalhes)"><input type="color" name="marca_cor_destaque" defaultValue={m.corDestaque} className="h-10 w-full" /></Campo>
          </div>
        </Bloco>

        <Bloco titulo="Tema">
          <div className="grid gap-3 sm:grid-cols-5">{TEMAS.map((t) => (
            <label key={t.id} className="cursor-pointer rounded-lg border border-borda p-3 text-sm has-[:checked]:ring-2 has-[:checked]:ring-primaria">
              <input type="radio" name="tema" value={t.id} defaultChecked={r.tema === t.id} className="sr-only" />
              <span className="mb-2 flex h-8 overflow-hidden rounded">{[t.tokens.fundo, t.tokens.primaria, t.tokens.destaque, t.tokens.texto].map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
              <b>{t.nome}</b><span className="block text-xs text-suave">{t.descricao}</span>
            </label>
          ))}</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {([["cor_primaria", "Cor principal", r.cores.primaria], ["cor_forte", "Cor forte (cabeçalho/rodapé)", r.cores.primariaForte], ["cor_destaque", "Cor de destaque", r.cores.destaque]] as const).map(([n, rot, v]) => (
              <div key={n}><Campo rotulo={rot}><input type="color" name={n} defaultValue={v ?? "#000000"} className="h-10 w-full" /></Campo><label className="text-xs"><input type="checkbox" name={`${n}_limpar`} defaultChecked={!v} /> usar a cor do tema</label></div>
            ))}
            <Campo rotulo="Fonte dos títulos"><select name="fonte_titulo" defaultValue={r.fonteTitulo} className="campo"><option value="tema">Do tema</option><option value="playfair">Playfair Display</option><option value="cormorant">Cormorant</option></select></Campo>
            <Campo rotulo="Fonte do texto"><select name="fonte_texto" defaultValue={r.fonteTexto} className="campo"><option value="tema">Do tema</option><option value="inter">Inter</option><option value="manrope">Manrope</option></select></Campo>
            <div className="flex items-end"><Interruptor nome="fundo_animado" rotulo="Fundo animado da lagoa (nas cores do tema)" marcado={r.fundoAnimado} /></div>
            <div className="flex items-end"><Interruptor nome="cabecalho_transparente" rotulo="Cabeçalho transparente sobre o topo" marcado={r.cabecalhoTransparente} /></div>
          </div>
        </Bloco>

        <Bloco titulo="Topo (hero)">
          <div className="grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Tipo"><select name="hero_tipo" defaultValue={r.hero.tipo} className="campo"><option value="gradiente">Gradiente (sem foto)</option><option value="imagem">Imagem</option><option value="carrossel">Carrossel</option><option value="video">Vídeo</option></select></Campo>
            <Campo rotulo="IDs das imagens" className="sm:col-span-2" dica="Números das mídias, separados por vírgula."><input name="hero_midias" defaultValue={r.hero.midias.join(",")} className="campo" /></Campo>
            <Campo rotulo="Imagem para celular (ID)"><input name="hero_mobile" defaultValue={r.hero.midiaMobile ?? ""} className="campo" /></Campo>
            <Campo rotulo="Vídeo (ID)"><input name="hero_video" defaultValue={r.hero.video ?? ""} className="campo" /></Campo>
            <Campo rotulo="Capa do vídeo (ID)"><input name="hero_poster" defaultValue={r.hero.poster ?? ""} className="campo" /></Campo>
            <Campo rotulo="Troca do carrossel (s)"><input type="number" name="hero_transicao" min={3} max={20} defaultValue={r.hero.transicaoSeg} className="campo" /></Campo>
            <Campo rotulo="Escurecimento (%)"><input type="number" name="hero_escurecimento" min={0} max={80} defaultValue={r.hero.escurecimento} className="campo" /></Campo>
            <Campo rotulo="Desfoque (px)"><input type="number" name="hero_desfoque" min={0} max={8} defaultValue={r.hero.desfoque} className="campo" /></Campo>
            <Campo rotulo="Enquadramento"><select name="hero_posicao" defaultValue={r.hero.posicao} className="campo"><option value="center">Centro</option><option value="top">Topo</option><option value="bottom">Base</option></select></Campo>
            <Campo rotulo="Altura"><select name="hero_altura" defaultValue={r.hero.altura} className="campo"><option value="media">Média</option><option value="alta">Alta</option><option value="tela">Tela cheia</option></select></Campo>
            <Campo rotulo="Título" className="sm:col-span-4"><input name="hero_titulo" defaultValue={r.hero.titulo} className="campo" /></Campo>
            <Campo rotulo="Subtítulo" className="sm:col-span-4"><input name="hero_subtitulo" defaultValue={r.hero.subtitulo} className="campo" /></Campo>
            <Campo rotulo="Botão principal" className="sm:col-span-2"><input name="hero_botao1" defaultValue={r.hero.botaoPrincipal} className="campo" /></Campo>
            <Campo rotulo="Botão secundário" className="sm:col-span-2"><input name="hero_botao2" defaultValue={r.hero.botaoSecundario} className="campo" /></Campo>
          </div>
        </Bloco>

        <Bloco titulo="Seções da página inicial">
          <ul className="divide-y divide-borda">{r.secoes.map((s, i) => (
            <li key={s.id} className="grid gap-3 py-3 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-2"><Interruptor nome={`s_${s.id}_ativo`} rotulo={SECOES[s.id]} marcado={s.ativo} /></div>
              <Campo rotulo="Ordem" className="sm:col-span-1"><input type="number" name={`s_${s.id}_ordem`} defaultValue={i + 1} className="campo" /></Campo>
              <Campo rotulo="Título" className="sm:col-span-3"><input name={`s_${s.id}_titulo`} defaultValue={s.titulo} className="campo" /></Campo>
              <Campo rotulo="Descrição" className="sm:col-span-4"><input name={`s_${s.id}_descricao`} defaultValue={s.descricao} className="campo" /></Campo>
              <Campo rotulo="Espaço" className="sm:col-span-2"><select name={`s_${s.id}_espaco`} defaultValue={s.espaco} className="campo"><option value="compacto">Compacto</option><option value="normal">Normal</option><option value="amplo">Amplo</option></select></Campo>
            </li>
          ))}</ul>
        </Bloco>

        <Bloco titulo="Sobre, encerramento e rodapé">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Título “Sobre”"><input name="sobre_titulo" defaultValue={r.sobre.titulo} className="campo" /></Campo>
            <Campo rotulo="Fotos do “Sobre” (IDs)"><input name="sobre_midias" defaultValue={r.sobre.midias.join(",")} className="campo" /></Campo>
            <Campo rotulo="Texto “Sobre”" className="sm:col-span-2" dica="Conte a história real da propriedade. Vazio = seção oculta."><textarea name="sobre_texto" defaultValue={r.sobre.texto} rows={5} className="campo" /></Campo>
            <Campo rotulo="Sobre os proprietários (opcional)" className="sm:col-span-2"><textarea name="sobre_proprietarios" defaultValue={r.sobre.proprietarios} rows={2} className="campo" /></Campo>
            <Campo rotulo="Título do encerramento"><input name="cta_titulo" defaultValue={r.cta.titulo} className="campo" /></Campo>
            <Campo rotulo="Botão do encerramento"><input name="cta_botao" defaultValue={r.cta.botao} className="campo" /></Campo>
            <Campo rotulo="Texto do encerramento" className="sm:col-span-2"><input name="cta_texto" defaultValue={r.cta.texto} className="campo" /></Campo>
            <Campo rotulo="Texto do rodapé" className="sm:col-span-2"><input name="rodape_texto" defaultValue={r.rodapeTexto} className="campo" /></Campo>
          </div>
        </Bloco>

        <Bloco titulo="Instagram (curadoria manual)">
          <p className="mb-2 text-sm text-suave">O site não copia publicações automaticamente. Para cada publicação que deseja exibir, envie a imagem em Mídias e informe uma linha: <code>ID | link da publicação | legenda</code>.</p>
          <textarea name="instagram_posts" rows={4} defaultValue={r.instagramPosts.map((p) => `${p.midia} | ${p.link} | ${p.legenda}`).join("\n")} className="campo font-mono text-sm" />
        </Bloco>
      </FormAdmin>

      <Bloco titulo="Histórico de versões">
        {historico.length ? <ul className="text-sm">{historico.map((h) => (
          <li key={h.id} className="flex items-center justify-between border-b border-borda py-1"><span>{formatarDataHora(h.em)} — {h.usuario_nome}</span><FormAdmin acao={restaurarAparencia} botao="Carregar no rascunho"><input type="hidden" name="id" value={h.id} /></FormAdmin></li>
        ))}</ul> : <p className="text-sm text-suave">Sem histórico ainda.</p>}
        <Expansivel resumo="Como funciona"><p className="text-sm text-suave">Cada gravação guarda uma cópia. Carregar uma versão antiga só altera o rascunho; publique depois de conferir.</p></Expansivel>
      </Bloco>
    </div>
  );
}
