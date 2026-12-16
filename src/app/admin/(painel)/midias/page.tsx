import { apagarMidia, atualizarMidia } from "@/app/admin/acoes-site";
import { EnviadorMidias } from "@/components/admin/enviador-midias";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Expansivel, Interruptor, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { LIMITE_ARMAZENAMENTO, listarMidias, urlMidia, usoArmazenamento } from "@/lib/midias";

export const metadata = { title: "Mídias" };
const mb = (b: number) => `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;

export default async function Midias({ searchParams }: PageProps<"/admin/midias">) {
  await exigirPermissao("site");
  const sp = await searchParams;
  const busca = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const tipo = sp.tipo === "imagem" || sp.tipo === "video" ? sp.tipo : undefined;
  const [midias, uso] = await Promise.all([listarMidias({ busca: busca || undefined, tipo }), usoArmazenamento()]);
  return (
    <div className="space-y-5">
      <Cabecalho titulo="Central de mídias" descricao={`Fotos e vídeos ficam no armazenamento R2. Uso: ${mb(uso)} de ${mb(LIMITE_ARMAZENAMENTO)}. Marque como “ilustrativa” qualquer imagem que não seja do próprio estabelecimento.`} />
      <Bloco titulo="Enviar arquivos"><EnviadorMidias /></Bloco>
      <form className="flex flex-wrap gap-2" method="get">
        <input name="q" defaultValue={busca} placeholder="Buscar por título, legenda…" className="campo max-w-xs" />
        <select name="tipo" defaultValue={tipo ?? ""} className="campo max-w-40"><option value="">Todos</option><option value="imagem">Imagens</option><option value="video">Vídeos</option></select>
        <button className="botao-sec">Filtrar</button>
      </form>
      {midias.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{midias.map((m) => (
          <li key={m.id} className="cartao overflow-hidden">
            {m.tipo === "imagem"
              ? // eslint-disable-next-line @next/next/no-img-element
                <img src={urlMidia(m.chave)} alt={m.alt} loading="lazy" className="aspect-video w-full object-cover" />
              : <video src={urlMidia(m.chave)} controls preload="metadata" className="aspect-video w-full bg-black" />}
            <div className="space-y-2 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-1"><b>#{m.id}</b> <span className="truncate">{m.titulo}</span> <Etiqueta>{m.categoria}</Etiqueta>{m.ilustrativa && <Etiqueta cor="ambar">ilustrativa</Etiqueta>}{m.galeria && <Etiqueta cor="verde">galeria</Etiqueta>}<span className="text-xs text-suave">{mb(m.tamanho)}</span></div>
              <Expansivel resumo="Editar">
                <FormAdmin acao={atualizarMidia} className="grid gap-2">
                  <input type="hidden" name="id" value={m.id} />
                  <Campo rotulo="Título"><input name="titulo" defaultValue={m.titulo} className="campo" /></Campo>
                  <Campo rotulo="Texto alternativo"><input name="alt" defaultValue={m.alt} className="campo" /></Campo>
                  <Campo rotulo="Legenda"><input name="legenda" defaultValue={m.legenda} className="campo" /></Campo>
                  <Campo rotulo="Crédito"><input name="credito" defaultValue={m.credito} className="campo" /></Campo>
                  <div className="grid grid-cols-3 gap-2"><Campo rotulo="Categoria"><input name="categoria" defaultValue={m.categoria} className="campo" /></Campo><Campo rotulo="Ordem"><input type="number" name="ordem" defaultValue={m.ordem} className="campo" /></Campo>{m.tipo === "video" && <Campo rotulo="Capa (ID)"><input name="poster" defaultValue={m.posterMidiaId ?? ""} className="campo" /></Campo>}</div>
                  <Interruptor nome="galeria" rotulo="Exibir na galeria pública" marcado={m.galeria} />
                  <Interruptor nome="ilustrativa" rotulo="Imagem ilustrativa" marcado={m.ilustrativa} />
                </FormAdmin>
                <FormAdmin acao={apagarMidia} botao="Excluir" perigo confirmarTexto="Excluir este arquivo definitivamente?" className="mt-2"><input type="hidden" name="id" value={m.id} /></FormAdmin>
              </Expansivel>
            </div>
          </li>
        ))}</ul>
      ) : <Vazio>Nenhuma mídia. Envie fotos reais da propriedade para começar.</Vazio>}
    </div>
  );
}
