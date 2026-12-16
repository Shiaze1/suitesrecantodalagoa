import { notFound } from "next/navigation";
import { salvarFotosSuite, salvarSuite } from "@/app/admin/acoes-catalogo";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Interruptor } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { listarComodidades, midiasDasSuites } from "@/lib/dados-site";
import { banco, todas } from "@/lib/db";
import { DIAS_CURTOS } from "@/lib/hospedagem/datas";
import { reaisParaCampo } from "@/lib/format";
import { listarMidias, urlMidia } from "@/lib/midias";
import { listarCategorias, listarSuites, type Suite } from "@/lib/motor/catalogo";

export const metadata = { title: "Suíte" };

export default async function EditarSuite({ params }: PageProps<"/admin/suites/[id]">) {
  await exigirPermissao("acomodacoes");
  const { id } = await params;
  const db = await banco();
  const nova = id === "nova";
  const s: Suite | undefined = nova ? undefined : (await listarSuites(db, { ids: [Number(id)], incluirArquivadas: true }))[0];
  if (!nova && !s) notFound();
  const [categorias, comodidades, marcadas, fotos, biblioteca] = await Promise.all([
    listarCategorias(db),
    listarComodidades(false),
    s ? todas<{ comodidade_id: number }>(db, "SELECT comodidade_id FROM suites_comodidades WHERE suite_id = ?", s.id) : [],
    s ? midiasDasSuites([s.id]) : new Map(),
    listarMidias({ tipo: "imagem" }),
  ]);
  const tem = new Set(marcadas.map((m) => m.comodidade_id));
  const atuais = s ? (fotos.get(s.id) ?? []) : [];
  return (
    <div className="max-w-5xl space-y-5">
      <Cabecalho titulo={s ? `${s.numero} · ${s.nome}` : "Nova suíte"} descricao="Valores em reais. Campos não preenchidos não aparecem no site. Não informe dados que ainda não foram confirmados." />
      <FormAdmin acao={salvarSuite} className="space-y-5" botao={s ? "Salvar suíte" : "Criar suíte"}>
        {s && <input type="hidden" name="id" value={s.id} />}
        <Bloco titulo="Identificação">
          <div className="grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Número/identificação"><input name="numero" defaultValue={s?.numero} className="campo" /></Campo>
            <Campo rotulo="Nome comercial" className="sm:col-span-2"><input name="nome" defaultValue={s?.nome} className="campo" /></Campo>
            <Campo rotulo="Categoria"><select name="categoria_id" defaultValue={s?.categoriaId} className="campo">{categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></Campo>
            <Campo rotulo="Endereço na web (slug)" dica="Vazio = gerado pelo nome."><input name="slug" defaultValue={s?.slug} className="campo" /></Campo>
            <Campo rotulo="Ordem"><input type="number" name="ordem" defaultValue={s?.ordem ?? 0} className="campo" /></Campo>
          </div>
          <div className="mt-3 grid gap-3">
            <Campo rotulo="Descrição curta"><input name="descricao_curta" defaultValue={s?.descricaoCurta} className="campo" maxLength={300} /></Campo>
            <Campo rotulo="Descrição completa"><textarea name="descricao" defaultValue={s?.descricao} rows={5} className="campo" /></Campo>
          </div>
        </Bloco>
        <Bloco titulo="Capacidade e características">
          <div className="grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Capacidade máxima"><input type="number" name="capacidade_max" min={1} defaultValue={s?.capacidadeMax ?? 2} className="campo" /></Campo>
            <Campo rotulo="Máx. adultos"><input type="number" name="adultos_max" min={1} defaultValue={s?.adultosMax ?? 2} className="campo" /></Campo>
            <Campo rotulo="Máx. crianças"><input type="number" name="criancas_max" min={0} defaultValue={s?.criancasMax ?? 0} className="campo" /></Campo>
            <Campo rotulo="Hóspedes inclusos na diária"><input type="number" name="hospedes_inclusos" min={1} defaultValue={s?.hospedesInclusos ?? 2} className="campo" /></Campo>
            <Campo rotulo="Camas"><input name="camas" defaultValue={s?.camas} className="campo" /></Campo>
            <Campo rotulo="Área (m²)"><input name="area_m2" defaultValue={s?.areaM2 ?? ""} className="campo" /></Campo>
            <Campo rotulo="Banheiro"><input name="banheiro" defaultValue={s?.banheiro} className="campo" /></Campo>
            <Campo rotulo="Vista"><input name="vista" defaultValue={s?.vista} className="campo" /></Campo>
            <Campo rotulo="Acessibilidade" className="sm:col-span-2"><input name="acessibilidade" defaultValue={s?.acessibilidade} className="campo" /></Campo>
            <Campo rotulo="Localização interna" className="sm:col-span-2"><input name="localizacao_interna" defaultValue={s?.localizacaoInterna} className="campo" /></Campo>
          </div>
          <Campo rotulo="Regras específicas" className="mt-3"><textarea name="regras" defaultValue={s?.regras} rows={3} className="campo" /></Campo>
          <fieldset className="mt-4"><legend className="rotulo mb-1">Comodidades (somente as reais)</legend>
            <div className="grid gap-1 sm:grid-cols-3">{comodidades.map((c) => <label key={c.id} className="flex gap-2 text-sm"><input type="checkbox" name="comodidade" value={c.id} defaultChecked={tem.has(c.id)} /> {c.nome}{!c.ativo && <span className="text-suave">(inativa)</span>}</label>)}</div>
          </fieldset>
        </Bloco>
        <Bloco titulo="Preços e estadia">
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Preço base por noite (R$)" dica="Usado quando não há preço do dia da semana, temporada ou tarifa manual."><input name="preco_base" defaultValue={reaisParaCampo(s?.precoBase)} className="campo" /></Campo>
            <Campo rotulo="Adicional por adulto extra (R$)"><input name="preco_hospede_adicional" defaultValue={reaisParaCampo(s?.precoHospedeAdicional)} className="campo" /></Campo>
            <Campo rotulo="Adicional por criança pagante (R$)"><input name="preco_crianca" defaultValue={reaisParaCampo(s?.precoCrianca)} className="campo" /></Campo>
          </div>
          <p className="rotulo mt-4">Preço por dia da semana (opcional, R$)</p>
          <div className="mt-1 grid grid-cols-4 gap-2 sm:grid-cols-7">{DIAS_CURTOS.map((d, i) => <Campo key={d} rotulo={d}><input name={`semana_${i}`} defaultValue={reaisParaCampo(s?.precosSemana[i])} className="campo" /></Campo>)}</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <Campo rotulo="Mínimo de noites"><input type="number" name="noites_min" min={1} defaultValue={s?.noitesMin ?? 1} className="campo" /></Campo>
            <Campo rotulo="Máximo de noites"><input type="number" name="noites_max" min={1} defaultValue={s?.noitesMax ?? 30} className="campo" /></Campo>
            <Campo rotulo="Entrada (HH:MM)" dica="Vazio = horário geral."><input name="checkin_hora" defaultValue={s?.checkinHora ?? ""} className="campo" /></Campo>
            <Campo rotulo="Saída (HH:MM)"><input name="checkout_hora" defaultValue={s?.checkoutHora ?? ""} className="campo" /></Campo>
          </div>
        </Bloco>
        <Bloco titulo="Publicação">
          <div className="grid gap-2 sm:grid-cols-2">
            <Interruptor nome="vendavel" rotulo="Disponível para venda" marcado={s ? s.vendavel : true} />
            <Interruptor nome="publica" rotulo="Exibir no site" marcado={s?.publica} />
            <Interruptor nome="reserva_direta" rotulo="Permitir reserva online" marcado={s ? s.reservaDireta : true} />
            <Interruptor nome="destaque" rotulo="Destaque na página inicial" marcado={s?.destaque} />
          </div>
        </Bloco>
      </FormAdmin>
      {s && (
        <Bloco titulo="Fotos da suíte">
          <p className="mb-3 text-sm text-suave">Envie as fotos em <a className="link" href="/admin/midias">Mídias</a> e informe os números (IDs) na ordem desejada. A primeira é a capa, salvo indicação.</p>
          <div className="mb-3 flex flex-wrap gap-2">{atuais.map((m: { id: number; chave: string; alt: string }) => (
            // eslint-disable-next-line @next/next/no-img-element
            <figure key={m.id} className="w-28 text-center text-xs"><img src={urlMidia(m.chave)} alt={m.alt} className="aspect-square w-28 rounded object-cover" />#{m.id}</figure>
          ))}</div>
          <FormAdmin acao={salvarFotosSuite} botao="Salvar fotos" className="grid gap-3 sm:grid-cols-3">
            <input type="hidden" name="id" value={s.id} />
            <Campo rotulo="IDs das fotos, em ordem" className="sm:col-span-2" dica={`Disponíveis: ${biblioteca.slice(0, 40).map((m) => `#${m.id}`).join(" ")}`}><input name="midias" defaultValue={atuais.map((m: { id: number }) => m.id).join(",")} className="campo" /></Campo>
            <Campo rotulo="ID da capa"><input name="capa" defaultValue={s.capaMidiaId ?? ""} className="campo" /></Campo>
          </FormAdmin>
        </Bloco>
      )}
    </div>
  );
}
