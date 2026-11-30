import type { ArquivoContrato, Contrato, DadosContratos } from "@/lib/contratos/contratos";
import type { LeituraContrato } from "@/lib/contratos/fase2-query";
import type { ResultadoIAContrato } from "@/lib/contratos/fase2";
export const CID = "00000000-0000-4000-8000-000000000001";
export const FID = "00000000-0000-4000-8000-000000000002";
export const LID = "00000000-0000-4000-8000-000000000003";
export const contratoTeste: Contrato = {
  id: CID, codigo: "qa-fase2", contraparte: "Contraparte de teste", categoria: "fornecedor", tipo: "Fornecedor", novo_rede: false, subcategoria: null,
  razao_social: "Atual", cnpj_contraparte: null, objeto: "Objeto atual", resumo: null, inicio: null, fim: null, vencimento_tipo: null, vencimento: null,
  renovacao: null, renovacao_meses: null, aviso: null, aviso_dias: null, reajuste: null, multa: null, exclusividade: null, status_manual: null,
  compliance_aprovado: null, compliance_risco: null, compliance_data: null, compliance_fonte: null, obs: null, origem: null, fonte_dados: null,
  empresas_confirmadas: false, analisado_ia_em: null, pasta_uri: "file:///b!teste/pasta", pasta_web: null, revisar_motivo: null, dado_pessoal: false,
  criado_em: "2026-11-30T18:00:00Z", atualizado_em: "2026-11-30T18:00:00Z",
};
export const arquivoTeste: ArquivoContrato = { id: FID, contrato_id: CID, ordem: 1, nome: "contrato.pdf", tipo: "contrato", data_texto: null, uri: "file:///b!teste/arquivo", web: null, status_rede: "presente", modificado_rede_em: null, tipo_anterior: null, reclassificado_em: null };
export const resultadoTeste: ResultadoIAContrato = {
  campos: { razao_social: "Proposta", cnpj_contraparte: null, objeto: "Prestação de serviços", resumo: null, inicio: null, vencimento_tipo: null, vencimento: null, renovacao: null, renovacao_meses: null, aviso: null, aviso_dias: null, reajuste: null, multa: null, exclusividade: null },
  arquivo_principal: FID, arquivos: [{ id: FID, tipo: "contrato" }], empresas: ["BGI"], aditivos: [], nao_encontrados: ["cnpj_contraparte"],
};
export const leituraTeste: LeituraContrato = { id: LID, contrato_id: CID, resultado: resultadoTeste, arquivos_lidos: [], status: "pendente_revisao", modelo: "openai/gpt-6-astra", criado_em: "2026-11-30T18:00:00Z", decidido_em: null, decidido_por: null, criado_por: CID, lote_id: LID, processamento: "concluido", contrato_atualizado_em: contratoTeste.atualizado_em };
export const dadosTeste: DadosContratos = { contratos: [contratoTeste], arquivos: [arquivoTeste], aditivos: [], empresas: [], sociedades: [{ id: "00000000-0000-4000-8000-000000000004", sigla: "BGI", nome: "Empresa de teste", cnpj: null, externa: false }] };