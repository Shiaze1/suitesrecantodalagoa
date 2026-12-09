import { publicarPolitica, salvarPolitica } from "@/app/admin/acoes-site";
import { FormAdmin } from "@/components/admin/form-admin";
import { Bloco, Cabecalho, Campo, Etiqueta, Expansivel } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { POLITICAS } from "@/lib/dados-site";
import { banco, todas } from "@/lib/db";
import { formatarDataHora } from "@/lib/format";

export const metadata = { title: "Políticas" };
type V = { id: number; slug: string; versao: number; titulo: string; conteudo: string; status: string; criado_em: string; publicada_em: string | null; aprovada_por: string | null };

export default async function Politicas() {
  await exigirPermissao("site");
  const versoes = await todas<V>(await banco(), "SELECT * FROM politicas_versoes ORDER BY slug, versao DESC");
  return (
    <div className="max-w-5xl space-y-5">
      <Cabecalho titulo="Políticas e termos" descricao="Textos versionados. Cada reserva guarda a versão aceita pelo hóspede; publicar uma nova versão não altera reservas anteriores. Recomenda-se revisão jurídica antes de publicar." />
      {(Object.entries(POLITICAS) as [string, string][]).map(([slug, nome]) => {
        const lista = versoes.filter((v) => v.slug === slug);
        const pub = lista.find((v) => v.status === "publicada");
        const rasc = lista.find((v) => v.status === "rascunho");
        const base = rasc ?? pub;
        return (
          <Bloco key={slug} titulo={nome} acoes={pub ? <Etiqueta cor="verde">v{pub.versao} publicada</Etiqueta> : <Etiqueta cor="vermelho">não publicada</Etiqueta>}>
            <FormAdmin acao={salvarPolitica} botao="Salvar rascunho" className="space-y-3">
              <input type="hidden" name="slug" value={slug} />
              <Campo rotulo="Título"><input name="titulo" defaultValue={base?.titulo ?? nome} className="campo" /></Campo>
              <Campo rotulo="Texto" dica="Parágrafos separados por linha em branco. Linhas iniciadas com “## ” viram subtítulos."><textarea name="conteudo" defaultValue={base?.conteudo ?? ""} rows={8} className="campo" /></Campo>
            </FormAdmin>
            {rasc && <div className="mt-3 flex items-center gap-3 text-sm"><Etiqueta cor="ambar">rascunho v{rasc.versao}</Etiqueta><FormAdmin acao={publicarPolitica} botao="Publicar esta versão" confirmarTexto={`Publicar a versão ${rasc.versao} de “${nome}”?`}><input type="hidden" name="slug" value={slug} /></FormAdmin></div>}
            {lista.length > 0 && <Expansivel resumo="Histórico"><ul className="text-sm">{lista.map((v) => <li key={v.id} className="border-b border-borda py-1">v{v.versao} · {v.status} · {formatarDataHora(v.publicada_em ?? v.criado_em)}{v.aprovada_por && ` · ${v.aprovada_por}`}</li>)}</ul></Expansivel>}
          </Bloco>
        );
      })}
    </div>
  );
}
