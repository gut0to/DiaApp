import type { Bloco, DiaISO, Subtarefa } from './types';

const MS_DIA = 86_400_000;

/**
 * A frase do dia (D34): gira entre todas as frases dos blocos do tipo "frase",
 * na ordem dos blocos e das frases, uma por dia lógico. Sem frases: null.
 */
export function fraseDoDia(blocos: readonly Bloco[], subtarefas: readonly Subtarefa[], dia: DiaISO): Subtarefa | null {
  if (!dia) return null;
  const ordemBloco = new Map(blocos.filter((b) => b.tipo === 'frase').map((b) => [b.id, b.ordem]));
  const frases = subtarefas
    .filter((s) => ordemBloco.has(s.blocoId) && s.texto.trim().length > 0)
    .sort((a, b) => (ordemBloco.get(a.blocoId) ?? 0) - (ordemBloco.get(b.blocoId) ?? 0) || a.ordem - b.ordem);
  if (frases.length === 0) return null;
  const [a, m, d] = dia.split('-').map(Number);
  const n = Math.round(Date.UTC(a, m - 1, d) / MS_DIA);
  return frases[((n % frases.length) + frases.length) % frases.length];
}
