import { createFileRoute, Link } from "@tanstack/react-router";
import { MENU_LEGAL } from "@/config/menuLegal";
import { MENU_COMPLIANCE } from "@/config/menuCompliance";
import { MENU_GENTE } from "@/config/menuGente";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Butiá GG, Legal & Compliance" },
      { name: "description", content: "Butiá GG, Legal & Compliance — ferramentas internas da Butiá Investimentos." },
      { property: "og:title", content: "Butiá GG, Legal & Compliance" },
      { property: "og:description", content: "Ferramentas internas da Butiá Investimentos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Inicio,
});

function Inicio() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <h1 className="font-display text-3xl font-semibold text-primary">Bem-vindo ao Butiá GG, Legal &amp; Compliance</h1>
      <p className="mt-2 text-muted-foreground">Escolha um módulo para começar.</p>
      <div className="mt-8 space-y-10">
        {[{ titulo: "GENTE-GESTÃO", itens: MENU_GENTE }, { titulo: "LEGAL", itens: MENU_LEGAL }, { titulo: "COMPLIANCE", itens: MENU_COMPLIANCE }].map((s) => ({ ...s, itens: s.itens.filter((m) => !m.emBreve) })).map((secao) => <section key={secao.titulo} aria-label={secao.titulo}>
          <h2 className="border-b border-accent pb-2 font-display text-sm font-semibold uppercase text-primary">{secao.titulo}</h2>
          {secao.itens.length === 0 ? <div className="mt-4 rounded-lg border border-dashed px-5 py-6 text-sm text-muted-foreground">Módulos em breve</div> : <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {secao.itens.map((m) => {
          const Icone = m.icone;
          return (
            <Link key={m.id} to={m.to} className="group rounded-lg border bg-card p-5 transition hover:border-accent hover:shadow-md">
              <Icone className="h-6 w-6 text-accent" />
              <p className="mt-3 font-display text-lg font-semibold text-primary group-hover:text-accent">{m.titulo}</p>
              <p className="mt-1 text-sm text-muted-foreground">{m.descricao}</p>
            </Link>
          );
        })}
          </div>}
        </section>)}
      </div>
    </main>
  );
}
