import type { Bloco, DiaISO, Subtarefa } from './types';

/** Campos que quem cria a subtarefa escolhe; o resto nasce com o valor padrão. */
export type CamposNovaSubtarefa = Pick<Subtarefa, 'id' | 'blocoId' | 'texto' | 'ordem' | 'criadoEm'> &
  Partial<Pick<Subtarefa, 'rotina' | 'dataMarcada' | 'significado' | 'exemplo'>>;

/** Fábrica única de subtarefa nova (criar, importar palavras, blocos iniciais). */
export function novaSubtarefa(c: CamposNovaSubtarefa): Subtarefa {
  return {
    id: c.id,
    blocoId: c.blocoId,
    texto: c.texto,
    ordem: c.ordem,
    rotina: c.rotina ?? false,
    dataMarcada: c.dataMarcada ?? null,
    concluidaEm: null,
    significado: c.significado ?? null,
    exemplo: c.exemplo ?? null,
    vistaEm: null,
    intervaloDias: 0,
    proximaRevisao: null,
    criadoEm: c.criadoEm,
  };
}

/**
 * Data marcada ao salvar (D33): só tarefas pontuais com a chave "Marcar data" ligada têm data.
 * Rotina, palavra e frase nunca têm.
 */
export function dataAoSalvar(
  bloco: Pick<Bloco, 'tipo'>,
  sub: Pick<Subtarefa, 'rotina' | 'dataMarcada'>,
  marcarData: boolean,
): DiaISO | null {
  return bloco.tipo === 'tarefa' && !sub.rotina && marcarData ? sub.dataMarcada : null;
}

/** A chave "Marcar data" começa ligada se a subtarefa já tem data ou se o bloco é de agenda. */
export function marcarDataPorPadrao(bloco: Pick<Bloco, 'dataPadrao'>, sub: Pick<Subtarefa, 'dataMarcada'>): boolean {
  return sub.dataMarcada !== null || bloco.dataPadrao;
}
