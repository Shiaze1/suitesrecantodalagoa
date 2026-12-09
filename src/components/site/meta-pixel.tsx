"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Meta Pixel com consentimento (LGPD): só carrega depois que o visitante aceita os cookies de medição.
// PageView em toda troca de página; os demais eventos usam rastrearMeta()/<EventoMeta />.
// Eventos pedidos antes do carregamento ficam numa fila e são enviados ao aceitar.

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
type Pendente = { nome: string; dados: Record<string, unknown>; eventId?: string };
declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
    __srlMeta?: { fila: Pendente[]; pronto: boolean };
  }
}

const COOKIE = "srl_cookies";
const lerConsentimento = () => document.cookie.match(/(?:^|;\s*)srl_cookies=([^;]+)/)?.[1] ?? null;
const estado = () => (window.__srlMeta ??= { fila: [], pronto: false });

function enviar({ nome, dados, eventId }: Pendente) {
  if (eventId) {
    const chave = `srl_meta_${eventId}`;
    if (localStorage.getItem(chave)) return; // já enviado deste navegador
    localStorage.setItem(chave, "1");
  }
  window.fbq?.("track", nome, dados, eventId ? { eventID: eventId } : undefined);
}

// Dispara um evento padrão da Meta (Search, ViewContent, AddToCart, InitiateCheckout, Purchase).
export function rastrearMeta(nome: string, dados: Record<string, unknown> = {}, eventId?: string) {
  const e = estado();
  if (e.pronto) enviar({ nome, dados, eventId });
  else e.fila.push({ nome, dados, eventId });
}

function carregar(id: string) {
  if (window.fbq) return;
  const f: Fbq = function (...args: unknown[]) {
    if (f.callMethod) f.callMethod(...args);
    else f.queue!.push(args);
  } as Fbq;
  f.push = f;
  f.loaded = true;
  f.version = "2.0";
  f.queue = [];
  window.fbq = f;
  window._fbq = f;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  f("init", id);
}

export function MetaPixel({ id }: { id: string }) {
  const caminho = usePathname();
  const [consentimento, setConsentimento] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const q = requestAnimationFrame(() => setConsentimento(lerConsentimento()));
    return () => cancelAnimationFrame(q);
  }, []);

  useEffect(() => {
    if (consentimento !== "aceito") return;
    carregar(id);
    const e = estado();
    if (!e.pronto) {
      e.pronto = true;
      e.fila.splice(0).forEach(enviar);
    }
  }, [consentimento, id]);

  useEffect(() => {
    if (consentimento === "aceito") window.fbq?.("track", "PageView");
  }, [caminho, consentimento]);

  const escolher = (v: "aceito" | "recusado") => {
    document.cookie = `${COOKIE}=${v}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    if (v === "recusado") estado().fila.length = 0;
    setConsentimento(v);
  };

  if (consentimento !== null) return null;
  return (
    <div role="dialog" aria-label="Cookies" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border p-4 text-sm shadow-xl sm:flex sm:items-center sm:gap-4 print:hidden" style={{ background: "var(--t-superficie)", borderColor: "var(--t-borda)", color: "var(--t-texto)" }}>
      <p className="flex-1">
        Usamos cookies de medição (Meta Pixel) para entender o desempenho dos nossos anúncios. Você pode aceitar ou recusar.{" "}
        <Link href="/politicas/privacidade" className="link">Política de privacidade</Link>
      </p>
      <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
        <button type="button" className="botao-contorno" onClick={() => escolher("recusado")}>Recusar</button>
        <button type="button" className="botao" onClick={() => escolher("aceito")}>Aceitar</button>
      </div>
    </div>
  );
}

// Dispara um evento uma vez ao abrir a página.
export function EventoMeta({ nome, dados, eventId }: { nome: string; dados: Record<string, unknown>; eventId?: string }) {
  const chave = JSON.stringify([nome, dados, eventId]);
  useEffect(() => {
    rastrearMeta(nome, dados, eventId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return null;
}
