import Link from "next/link";

export function SemAcesso() {
  return (
    <div className="container-site max-w-xl pt-32 pb-20 text-center">
      <h1 className="text-3xl">Acesse sua reserva</h1>
      <p className="mt-3 text-suave">Por segurança, informe o código da reserva e o e-mail usado na compra, ou use o link enviado por e-mail.</p>
      <Link href="/minhas-reservas" className="botao mt-6">Consultar minha reserva</Link>
    </div>
  );
}
