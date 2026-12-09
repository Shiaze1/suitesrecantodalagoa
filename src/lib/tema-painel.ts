import { cssDosTokens, temaPorId } from "./temas";

// O painel usa sempre um visual neutro e legível, independente do tema público escolhido.
export const CSS_PAINEL = `:root{${cssDosTokens({ ...temaPorId("minimalista").tokens, textura: "none" })}--fonte-titulo:var(--fonte-inter);--fonte-texto:var(--fonte-inter);color-scheme:light}`;
