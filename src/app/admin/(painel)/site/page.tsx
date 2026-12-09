import { publicarSite, salvarConfigSite } from "@/app/admin/acoes-site";
import { FormAdmin } from "@/components/admin/form-admin";
import { Aviso, Bloco, Cabecalho, Campo, Interruptor } from "@/components/admin/ui";
import { exigirPermissao } from "@/lib/auth";
import { obterConfigSite } from "@/lib/db";
import { pendenciasConfiguracao } from "@/lib/painel";

export const metadata = { title: "Dados do site" };

export default async function Site() {
  await exigirPermissao("site");
  const [s, pend] = await Promise.all([obterConfigSite(), pendenciasConfiguracao()]);
  const T = ({ k, rotulo, dica, className, tipo = "text" }: { k: keyof typeof s; rotulo: string; dica?: string; className?: string; tipo?: string }) => (
    <Campo rotulo={rotulo} dica={dica} className={className}><input type={tipo} name={k} defaultValue={String(s[k] ?? "")} className="campo" /></Campo>
  );
  const A = ({ k, rotulo, dica }: { k: keyof typeof s; rotulo: string; dica?: string }) => (
    <Campo rotulo={rotulo} dica={dica} className="sm:col-span-2"><textarea name={k} defaultValue={String(s[k] ?? "")} rows={3} className="campo" /></Campo>
  );
  return (
    <div className="max-w-5xl space-y-5">
      <Cabecalho titulo="Dados do estabelecimento" descricao="Preencha apenas informações confirmadas. Campos vazios simplesmente não aparecem no site." />
      <Bloco titulo="Publicação do site">
        {s.publicado ? (
          <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">O site está <b>publicado</b> e pode ser indexado por buscadores.</p><FormAdmin acao={publicarSite} botao="Voltar ao modo preparação" perigo><input type="hidden" name="publicar" value="0" /></FormAdmin></div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm">O site está em <b>modo preparação</b>: exibe um aviso e não é indexado.</p>
            {pend.length > 0 && <Aviso tipo="alerta">Ainda há {pend.length} pendência(s) em <a className="link" href="/admin/primeiros-passos">Primeiros passos</a>. Recomenda-se resolvê-las antes de publicar.</Aviso>}
            <FormAdmin acao={publicarSite} botao="Publicar site" confirmarTexto="Publicar o site agora? Confira dados, fotos e políticas antes."><input type="hidden" name="publicar" value="1" /></FormAdmin>
          </div>
        )}
      </Bloco>
      <FormAdmin acao={salvarConfigSite} className="space-y-5" botao="Salvar dados">
        <Bloco titulo="Identidade">
          <div className="grid gap-3 sm:grid-cols-3">
            <T k="nome" rotulo="Nome" className="sm:col-span-2" /><T k="nomeCurto" rotulo="Nome curto" />
            <T k="slogan" rotulo="Slogan" className="sm:col-span-3" />
            <T k="razaoSocial" rotulo="Razão social" /><T k="cnpj" rotulo="CNPJ" /><T k="cadastur" rotulo="Cadastur" />
          </div>
        </Bloco>
        <Bloco titulo="Contato e atendimento">
          <div className="grid gap-3 sm:grid-cols-3">
            <T k="telefone" rotulo="Telefone" /><T k="whatsapp" rotulo="WhatsApp (com DDI 55)" dica="Somente números, ex.: 5548999999999" /><T k="email" rotulo="E-mail" tipo="email" />
            <T k="horarioAtendimento" rotulo="Horário de atendimento" className="sm:col-span-3" />
            <T k="mensagemWhatsApp" rotulo="Mensagem padrão do WhatsApp" className="sm:col-span-3" />
          </div>
          <div className="mt-2"><Interruptor nome="whatsappFlutuante" rotulo="Botão flutuante de WhatsApp" marcado={s.whatsappFlutuante} /></div>
        </Bloco>
        <Bloco titulo="Endereço e chegada">
          <div className="grid gap-3 sm:grid-cols-4">
            <T k="endereco" rotulo="Endereço" className="sm:col-span-2" /><T k="cidade" rotulo="Cidade" /><T k="uf" rotulo="UF" />
            <T k="cep" rotulo="CEP" /><T k="latitude" rotulo="Latitude" /><T k="longitude" rotulo="Longitude" />
            <div className="flex items-end"><Interruptor nome="ocultarCoordenadas" rotulo="Ocultar mapa exato" marcado={s.ocultarCoordenadas} /></div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <A k="orientacoesChegada" rotulo="Orientações de chegada" dica="Enviadas no lembrete de entrada." /><A k="estacionamento" rotulo="Estacionamento" /><A k="instrucoesEspeciais" rotulo="Instruções especiais" />
          </div>
        </Bloco>
        <Bloco titulo="Redes sociais">
          <div className="grid gap-3 sm:grid-cols-2"><T k="instagram" rotulo="Instagram" /><T k="facebook" rotulo="Facebook" /><T k="tiktok" rotulo="TikTok" /><T k="youtube" rotulo="YouTube" /></div>
        </Bloco>
        <Bloco titulo="Privacidade e medição">
          <div className="grid gap-3 sm:grid-cols-2">
            <T k="encarregadoDados" rotulo="Encarregado de dados (LGPD) — nome e contato" className="sm:col-span-2" />
            <T k="googleAnalyticsId" rotulo="Google Analytics (G-…)" dica="Só é carregado após consentimento de cookies." /><T k="metaPixelId" rotulo="Meta Pixel" dica="Só é carregado após consentimento." />
            <T k="searchConsole" rotulo="Verificação do Search Console (código)" />
          </div>
        </Bloco>
      </FormAdmin>
    </div>
  );
}
