import { describe, expect, it } from "vitest";
import { alertasAbertos, atoVigente, atosDaSociedade, rotuloAlteracao, rotuloPontos, validarNumeroAto, type Alerta, type Ato, type Sociedade } from "@/lib/societario/contratos-sociais";

const ato = (numero: number, sociedade_id = "s1") => ({ id: `a${numero}${sociedade_id}`, sociedade_id, numero, titulo: rotuloAlteracao(numero) }) as Ato;
const soc = (ato_vigente: number | null) => ({ id: "s1", ato_vigente }) as Sociedade;

describe("contratos sociais", () => {
  const atos = [ato(0), ato(2), ato(1), ato(5, "s2")];
  it("ordena o histórico do mais recente para o mais antigo", () => {
    expect(atosDaSociedade(atos, "s1").map((a) => a.numero)).toEqual([2, 1, 0]);
  });
  it("usa o ato vigente marcado na sociedade", () => {
    expect(atoVigente(soc(1), atos)?.numero).toBe(1);
  });
  it("sem marcação, o vigente é o mais recente", () => {
    expect(atoVigente(soc(null), atos)?.numero).toBe(2);
  });
  it("conta só alertas abertos da sociedade", () => {
    const al = [{ sociedade_id: "s1", resolvido: false }, { sociedade_id: "s1", resolvido: true }, { sociedade_id: "s2", resolvido: false }] as Alerta[];
    expect(alertasAbertos(al, "s1")).toHaveLength(1);
  });
  it("nomeia o ato 0 como contrato original", () => {
    expect(rotuloAlteracao(0)).toBe("Contrato social original");
    expect(rotuloAlteracao(3)).toBe("3ª alteração");
    expect(rotuloPontos(1)).toBe("1 ponto de atenção");
    expect(rotuloPontos(2)).toBe("2 pontos de atenção");
  });
  it("recusa números fracionários e vazios", () => {
    expect(() => validarNumeroAto("1.5", atos, "s1")).toThrow("inteiro");
    expect(() => validarNumeroAto("", atos, "s1")).toThrow("inteiro");
  });
  it("permite manter o próprio número e usar número existente só em outra sociedade", () => {
    expect(validarNumeroAto("1", atos, "s1", "a1s1")).toBe(1);
    expect(validarNumeroAto("5", atos, "s1", "a1s1")).toBe(5);
  });
});
