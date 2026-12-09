import { excluirDepoimento, excluirPonto, salvarDepoimento, salvarFaq, salvarPonto } from "@/app/admin/acoes-site";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Interruptor, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco, lerConfigBruta, todas } from "@/lib/db";

export const metadata = { title: "Conteúdo" };

type Dep = { id: number; nome: string; origem: string; texto: string; nota: number | null; data: string | null; autorizado: number; publico: number; ordem: number };
type Ponto = { id: number; nome: string; tipo: string; descricao: string; distancia_km: number | null; tempo_min: number | null; link: string | null; midia_id: number | null; verificado: number; publico: number; ordem: number };

function CamposDep({ d }: { d?: Dep }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {d && <input type="hidden" name="id" value={d.id} />}
      <Campo rotulo="Nome (como autorizado)"><input name="nome" defaultValue={d?.nome} className="campo" /></Campo>
      <Campo rotulo="Origem (cidade ou canal)"><input name="origem" defaultValue={d?.origem} className="campo" /></Campo>
      <Campo rotulo="Nota (1–5, opcional)"><input type="number" name="nota" min={1} max={5} defaultValue={d?.nota ?? ""} className="campo" /></Campo>
      <Campo rotulo="Data"><input type="date" name="data" defaultValue={d?.data ?? ""} className="campo" /></Campo>
      <Campo rotulo="Texto (exatamente como recebido)" className="sm:col-span-4"><textarea name="texto" defaultValue={d?.texto} rows={3} className="campo" /></Campo>
      <Campo rotulo="Ordem"><input type="number" name="ordem" defaultValue={d?.ordem ?? 0} className="campo" /></Campo>
      <div className="flex flex-wrap items-end gap-4 sm:col-span-3"><Interruptor nome="autorizado" rotulo="Hóspede autorizou a publicação" marcado={!!d?.autorizado} /><Interruptor nome="publico" rotulo="Exibir no site" marcado={!!d?.publico} /></div>
    </div>
  );
}

function CamposPonto({ p }: { p?: Ponto }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <Campo rotulo="Nome"><input name="nome" defaultValue={p?.nome} className="campo" /></Campo>
      <Campo rotulo="Tipo"><select name="tipo" defaultValue={p?.tipo ?? "turismo"} className="campo">{["praia", "lagoa", "restaurante", "comercio", "turismo", "trilha", "servico"].map((t) => <option key={t}>{t}</option>)}</select></Campo>
      <Campo rotulo="Distância (km)"><input name="distancia_km" defaultValue={p?.distancia_km ?? ""} className="campo" /></Campo>
      <Campo rotulo="Tempo (min)"><input type="number" name="tempo_min" defaultValue={p?.tempo_min ?? ""} className="campo" /></Campo>
      <Campo rotulo="Descrição" className="sm:col-span-2"><input name="descricao" defaultValue={p?.descricao} className="campo" /></Campo>
      <Campo rotulo="Link (https)"><input name="link" defaultValue={p?.link ?? ""} className="campo" /></Campo>
      <Campo rotulo="Foto (ID da mídia)"><input name="midia_id" defaultValue={p?.midia_id ?? ""} className="campo" /></Campo>
      <Campo rotulo="Ordem"><input type="number" name="ordem" defaultValue={p?.ordem ?? 0} className="campo" /></Campo>
      <div className="flex flex-wrap items-end gap-4 sm:col-span-3"><Interruptor nome="verificado" rotulo="Informações conferidas" marcado={!!p?.verificado} /><Interruptor nome="publico" rotulo="Exibir no site" marcado={!!p?.publico} /></div>
    </div>
  );
}

export default async function Conteudo() {
  await exigirPermissao("site");
  const db = await banco();
  const [deps, pontos, faq] = await Promise.all([
    todas<Dep>(db, "SELECT * FROM depoimentos ORDER BY ordem, id DESC"),
    todas<Ponto>(db, "SELECT * FROM pontos_regiao ORDER BY ordem, nome"),
    lerConfigBruta<{ pergunta: string; resposta: string }[]>(db, "faq"),
  ]);
  const perguntas = [...(faq ?? []), { pergunta: "", resposta: "" }, { pergunta: "", resposta: "" }];
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Conteúdo do site" descricao="Somente conteúdo real e autorizado. Nada é inventado ou copiado automaticamente de redes sociais." />
      <Bloco titulo="Depoimentos" acoes={<Expansivel resumo="+ Novo depoimento"><FormAdmin acao={salvarDepoimento} botao="Criar"><CamposDep /></FormAdmin></Expansivel>}>
        {deps.length ? <ul className="divide-y divide-borda">{deps.map((d) => (
          <li key={d.id} className="py-3">
            <Expansivel resumo={<span className="flex flex-wrap items-center gap-2"><b>{d.nome}</b> <span className="text-suave">{d.texto.slice(0, 80)}…</span> {d.publico ? <Etiqueta cor="verde">no site</Etiqueta> : <Etiqueta>oculto</Etiqueta>} {!d.autorizado && <Etiqueta cor="ambar">sem autorização</Etiqueta>}</span>}>
              <FormAdmin acao={salvarDepoimento} botao="Salvar"><CamposDep d={d} /></FormAdmin>
              <FormAdmin acao={excluirDepoimento} botao="Excluir" perigo className="mt-2"><input type="hidden" name="id" value={d.id} /></FormAdmin>
            </Expansivel>
          </li>
        ))}</ul> : <Vazio>Nenhum depoimento. A seção fica oculta até haver depoimentos reais autorizados.</Vazio>}
      </Bloco>
      <Bloco titulo="Conheça a região" acoes={<Expansivel resumo="+ Novo ponto"><FormAdmin acao={salvarPonto} botao="Criar"><CamposPonto /></FormAdmin></Expansivel>}>
        {pontos.length ? <ul className="divide-y divide-borda">{pontos.map((p) => (
          <li key={p.id} className="py-3">
            <Expansivel resumo={<span className="flex flex-wrap items-center gap-2"><b>{p.nome}</b> <Etiqueta>{p.tipo}</Etiqueta> {p.publico ? <Etiqueta cor="verde">no site</Etiqueta> : <Etiqueta>oculto</Etiqueta>} {!p.verificado && <Etiqueta cor="ambar">não conferido</Etiqueta>}</span>}>
              <FormAdmin acao={salvarPonto} botao="Salvar"><CamposPonto p={p} /></FormAdmin>
              <FormAdmin acao={excluirPonto} botao="Excluir" perigo className="mt-2"><input type="hidden" name="id" value={p.id} /></FormAdmin>
            </Expansivel>
          </li>
        ))}</ul> : <Vazio>Nenhum ponto cadastrado.</Vazio>}
      </Bloco>
      <Bloco titulo="Perguntas frequentes (adicionais)">
        <p className="mb-3 text-sm text-suave">As respostas sobre horários, pagamento e crianças já vêm das configurações. Aqui você acrescenta outras. Deixe em branco para remover.</p>
        <FormAdmin acao={salvarFaq} botao="Salvar perguntas" className="space-y-3">
          {perguntas.map((q, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-3">
              <input name="pergunta" defaultValue={q.pergunta} placeholder="Pergunta" className="campo" />
              <textarea name="resposta" defaultValue={q.resposta} placeholder="Resposta" rows={2} className="campo sm:col-span-2" />
            </div>
          ))}
        </FormAdmin>
      </Bloco>
    </div>
  );
}
