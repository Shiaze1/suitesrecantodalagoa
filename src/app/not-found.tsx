import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main className="container-site flex min-h-[70vh] flex-col items-center justify-center py-20 text-center">
      <p className="text-sm uppercase tracking-[0.3em] text-suave">Erro 404</p>
      <h1 className="mt-3 text-4xl">Página não encontrada</h1>
      <p className="mt-3 text-suave">O endereço pode ter mudado. Que tal voltar ao início?</p>
      <Link href="/" className="botao mt-6">Ir para a página inicial</Link>
    </main>
  );
}
