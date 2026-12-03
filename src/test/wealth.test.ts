import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { buscaFamilias } from "@/lib/wealth/busca";
import { destinoOrigem, rascunhoDeFamilia, ORIGENS } from "@/lib/tarefas/tarefas";
import {
  ajustarClasse, camposDaClasse, filtrarFamilias, idade, lerValor, menor, proximoCodigo, resumoFamilia, validarConjuge, validarNascimento, validarUF, validarValor,
  type DadosWealth, type Familia,
} from "@/lib/wealth/wealth";

const sql = readFileSync("drizzle/migrations/0021_wealth_planning.sql", "utf8");
const fam = (o: Partial<Familia>): Familia => ({ id: "f1", codigo: "FAM-01", nome: "Silva", exemplo: false, ...o } as Familia);

describe("código da família", () => {
  it("gera o próximo FAM-NN", () => {
    expect(proximoCodigo([])).toBe("FAM-01");
    expect(proximoCodigo(["FAM-01", "FAM-09", "outro"])).toBe("FAM-10");
    expect(proximoCodigo(["FAM-99"])).toBe("FAM-100");
  });
});

describe("membros", () => {
  it("calcula idade e menor pelo dia de São Paulo", () => {
    expect(idade("2010-12-04", "2026-12-03")).toBe(15);
    expect(idade("2010-12-03", "2026-12-03")).toBe(16);
    expect(menor("2010-01-01", "2026-12-03")).toBe(true);
    expect(menor("2000-01-01", "2026-12-03")).toBe(false);
  });
  it("nascimento deve estar no passado", () => {
    expect(validarNascimento("2026-12-03", "2026-12-03")).not.toBeNull();
    expect(validarNascimento("1980-05-01", "2026-12-03")).toBeNull();
  });
  it("no máximo um cônjuge ou companheiro por família", () => {
    const ms = [{ id: "a", parentesco: "conjuge" }, { id: "b", parentesco: "filho" }];
    expect(validarConjuge(ms, "b", "companheiro")).not.toBeNull();
    expect(validarConjuge(ms, "a", "companheiro")).toBeNull();
    expect(validarConjuge(ms, "b", "neto")).toBeNull();
    expect(sql).toMatch(/UNIQUE INDEX wealth_membros_um_conjuge[^;]*WHERE parentesco IN \('conjuge','companheiro'\)/);
  });
});

describe("bens: campos condicionais por classe", () => {
  it("UF e pendência só em imóvel; acordo só em participação; beneficiários só em previdência/seguro", () => {
    expect(camposDaClasse("imovel")).toEqual({ uf: true, pendencia: true, acordo: false, beneficiarios: false, comunicacao: true });
    expect(camposDaClasse("participacao")).toMatchObject({ uf: false, acordo: true, comunicacao: true });
    for (const c of ["vgbl", "pgbl", "seguro"]) expect(camposDaClasse(c)).toMatchObject({ beneficiarios: true, comunicacao: false });
  });
  it("trocar a classe limpa os campos que deixam de valer", () => {
    expect(ajustarClasse("vgbl")).toEqual({ classe: "vgbl", uf: null, pendencia: null, acordo_socios: null, comunicacao: null });
    expect(ajustarClasse("imovel")).toEqual({ classe: "imovel", acordo_socios: null, beneficiarios: null });
  });
  it("valor não negativo e UF com 2 letras", () => {
    expect(validarValor(-1)).not.toBeNull();
    expect(validarValor(0)).toBeNull();
    expect(lerValor("1.234,56")).toBe(1234.56);
    expect(validarUF("MG")).toBeNull();
    expect(validarUF("M")).not.toBeNull();
    expect(sql).toMatch(/valor numeric\(15,2\) CHECK \(valor >= 0\)/);
  });
});

describe("lista", () => {
  const d = { familias: [fam({}), fam({ id: "f2", nome: "Exemplo Souza", exemplo: true })], membros: [{ familia_id: "f1" }, { familia_id: "f1" }], bens: [{ familia_id: "f1" }],
    plano: [{ familia_id: "f1", status: "feito" }, { familia_id: "f1", status: "aberta" }, { familia_id: "f1", status: "descartada" }], dividas: [], estruturas: [], eventos: [] } as unknown as DadosWealth;
  it("conta membros, bens e etapas feitas/total (sem descartadas)", () => expect(resumoFamilia(d, "f1")).toEqual({ membros: 2, bens: 1, feitas: 1, total: 2 }));
  it("busca por nome e esconde exemplos por padrão", () => {
    expect(filtrarFamilias(d.familias, "", false).map((f) => f.id)).toEqual(["f1"]);
    expect(filtrarFamilias(d.familias, "souza", true).map((f) => f.id)).toEqual(["f2"]);
  });
});

describe("banco", () => {
  it("excluir família apaga em cascata as tabelas ligadas", () => {
    for (const t of ["membros", "bens", "dividas", "estruturas", "plano", "eventos"]) expect(sql).toMatch(new RegExp(`wealth_${t} \\([\\s\\S]*?REFERENCES public\\.wealth_familias\\(id\\) ON DELETE CASCADE`));
  });
  it("todas as tabelas têm RLS para autorizados e tarefas aceitam origem familia", () => {
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/usuario_autorizado\(\)/);
    expect(sql).toMatch(/origem_tipo IN \([^)]*'familia'\)/);
  });
});

describe("?abrir= e tarefas", () => {
  it("aceita só o id no endereço", () => expect(buscaFamilias.parse({ abrir: "f1" })).toEqual({ abrir: "f1" }));
  it("etapa vira rascunho de tarefa com origem familia, e Abrir origem volta à ficha", () => {
    const r = rascunhoDeFamilia("f1", { etapa: "Constituir holding", prazo: "2027-01-10" });
    expect(r).toEqual({ titulo: "Constituir holding", prazo: "2027-01-10", origem_tipo: "familia", origem_id: "f1", origem_chave: null });
    expect(ORIGENS.familia).toBe("Família");
    expect(destinoOrigem({ origem_tipo: "familia", origem_id: "f1" })).toEqual({ to: "/legal/wealth-planning/familias", search: { abrir: "f1" } });
  });
});

describe("privacidade", () => {
  it("sem exportação, sem log e sem IA no módulo", () => {
    const arquivos = [...readdirSync("src/components/wealth").map((f) => `src/components/wealth/${f}`), "src/lib/wealth/wealth.ts", "src/routes/_authenticated/legal/wealth-planning.familias.tsx"];
    for (const a of arquivos) {
      const s = readFileSync(a, "utf8");
      expect(s).not.toMatch(/Blob|\.csv|download|Exportar|console\.|ai-gateway/i);
    }
  });
});
