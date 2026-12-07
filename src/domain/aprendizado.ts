import { somarDias } from './dia';
import type { Bloco, DiaISO, Id, Subtarefa } from './types';

/** Resposta do usuário a uma palavra. */
export type Dificuldade = 'facil' | 'medio' | 'dificil';

/**
 * Repetição espaçada (D35). O intervalo cresce a cada acerto:
 * - Difícil: volta amanhã (intervalo volta a 1);
 * - Médio: intervalo × 1,5 (mínimo 2 dias);
 * - Fácil: intervalo × 2,5 (mínimo 4 dias).
 */
export function proximoIntervalo(atual: number, d: Dificuldade): number {
  if (d === 'dificil') return 1;
  if (d === 'medio') return Math.max(2, Math.round(atual * 1.5));
  return Math.max(4, Math.round(atual * 2.5));
}

/** Aplica a resposta: novo intervalo, dia da próxima revisão e quando foi vista. */
export function responderPalavra(palavra: Subtarefa, d: Dificuldade, dia: DiaISO, agoraISO: string): Subtarefa {
  const intervaloDias = proximoIntervalo(palavra.intervaloDias, d);
  return { ...palavra, intervaloDias, proximaRevisao: somarDias(dia, intervaloDias), vistaEm: agoraISO };
}

export interface PalavrasDoDia {
  /** Venceram hoje ou antes (todas entram). */
  revisoes: Id[];
  /** Nunca vistas, até o limite de novas por dia. */
  novas: Id[];
}

/**
 * Escolhe as palavras do dia no app inteiro (não por bloco).
 * Revisões: todas as vencidas (mais atrasadas primeiro). Novas: até `novasPorDia`.
 * Empate: ordem do bloco, depois ordem da subtarefa.
 */
export function escolherPalavras(
  blocosAprendizadoAtivos: Bloco[],
  subtarefas: Subtarefa[],
  hoje: DiaISO,
  novasPorDia: number,
  excluir: ReadonlySet<Id> = new Set(),
): PalavrasDoDia {
  const ordemBloco = new Map(blocosAprendizadoAtivos.map((b) => [b.id, b.ordem]));
  const candidatas = subtarefas.filter((s) => ordemBloco.has(s.blocoId) && !excluir.has(s.id));
  const porPosicao = (a: Subtarefa, b: Subtarefa) =>
    (ordemBloco.get(a.blocoId) ?? 0) - (ordemBloco.get(b.blocoId) ?? 0) || a.ordem - b.ordem;

  const revisoes = candidatas
    .filter((s) => s.proximaRevisao !== null && s.proximaRevisao <= hoje)
    .sort((a, b) => (a.proximaRevisao ?? '').localeCompare(b.proximaRevisao ?? '') || porPosicao(a, b))
    .map((s) => s.id);
  const novas = candidatas
    .filter((s) => s.proximaRevisao === null)
    .sort(porPosicao)
    .slice(0, Math.max(0, novasPorDia))
    .map((s) => s.id);
  return { revisoes, novas };
}
