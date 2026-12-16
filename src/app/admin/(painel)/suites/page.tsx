import Link from "next/link";
import { arquivarSuite, duplicarSuite } from "@/app/admin/acoes-catalogo";
import { FormAdmin } from "@/components/admin/form-admin";
import { Cabecalho, Etiqueta, Vazio } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { banco } from "@/lib/db";
import { formatarPreco } from "@/lib/format";
import { listarCategorias, listarSuites } from "@/lib/motor/catalogo";
import { STATUS_SUITE } from "@/lib/rotulos";

export const metadata = { title: "Suítes" };

export default async function Suites() {
  await exigirPermissao("acomodacoes");
  const db = await banco();
  const [suites, categorias] = await Promise.all([listarSuites(db, { incluirArquivadas: true }), listarCategorias(db)]);
  return (
    <div>
      <Cabecalho titulo="Suítes" descricao="Nenhuma suíte é criada automaticamente: cadastre apenas as acomodações reais. Suítes com histórico são arquivadas, nunca apagadas.">
        {categorias.length ? <Link href="/admin/suites/nova" className="botao">Nova suíte</Link> : <Link href="/admin/categorias" className="botao">Crie uma categoria primeiro</Link>}
      </Cabecalho>
      {suites.length ? (
        <div className="cartao overflow-x-auto">
          <table className="tabela w-full text-sm">
            <thead><tr><th>Nº</th><th>Nome</th><th>Capacidade</th><th>Preço base</th><th>Status</th><th>Site</th><th /></tr></thead>
            <tbody>{suites.map((s) => (
              <tr key={s.id} className={`border-t border-borda ${s.arquivadaEm ? "opacity-60" : ""}`}>
                <td className="px-3 py-2">{s.numero}</td>
                <td className="px-3 py-2"><Link href={`/admin/suites/${s.id}`} className="link">{s.nome}</Link></td>
                <td className="px-3 py-2">{s.capacidadeMax} ({s.adultosMax}A/{s.criancasMax}C)</td>
                <td className="px-3 py-2">{s.precoBase ? formatarPreco(s.precoBase) : <Etiqueta cor="vermelho">sem preço</Etiqueta>}</td>
                <td className="px-3 py-2"><Etiqueta cor={STATUS_SUITE[s.statusOperacional]?.[1]}>{STATUS_SUITE[s.statusOperacional]?.[0]}</Etiqueta></td>
                <td className="px-3 py-2">{s.arquivadaEm ? <Etiqueta>Arquivada</Etiqueta> : s.publica ? <Etiqueta cor="verde">Publicada</Etiqueta> : <Etiqueta>Oculta</Etiqueta>}{!s.vendavel && !s.arquivadaEm && <> <Etiqueta cor="ambar">Fora de venda</Etiqueta></>}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-2">
                    <FormAdmin acao={duplicarSuite} botao="Duplicar"><input type="hidden" name="id" value={s.id} /></FormAdmin>
                    <FormAdmin acao={arquivarSuite} botao={s.arquivadaEm ? "Restaurar" : "Arquivar"} perigo={!s.arquivadaEm}><input type="hidden" name="id" value={s.id} />{s.arquivadaEm && <input type="hidden" name="restaurar" value="1" />}</FormAdmin>
                  </div>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <Vazio>Nenhuma suíte cadastrada.</Vazio>}
    </div>
  );
}
