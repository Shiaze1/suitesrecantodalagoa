import type { Metadata } from "next";
import { FormConsulta } from "@/components/site/form-consulta";
import { CabecalhoPagina } from "@/components/site/secao";

export const metadata: Metadata = { title: "Minhas reservas" };

export default function MinhasReservas() {
  return (
    <>
      <CabecalhoPagina titulo="Minhas reservas" descricao="Consulte status, pagamento e voucher com o código da reserva e o e-mail informado." />
      <div className="container-site max-w-lg py-12"><FormConsulta /></div>
    </>
  );
}
