import type { Bloco, Id, Subtarefa } from './types';

/**
 * Escolhe as palavras do dia no app inteiro (não por bloco).
 * Ordem: não aprendidas antes; nunca vistas antes; vistas há mais tempo antes.
 * Empate: ordem do bloco, depois ordem da subtarefa.
 */
export function escolherPalavras(
  blocosAprendizadoAtivos: Bloco[],
  subtarefas: Subtarefa[],
  n: number,
  excluir: ReadonlySet<Id> = new Set(),
): Id[] {
  if (n <= 0) return [];
  const ordemBloco = new Map(blocosAprendizadoAtivos.map((b) => [b.id, b.ordem]));
  const candidatas = subtarefas.filter(
    (s) => ordemBloco.has(s.blocoId) && !excluir.has(s.id),
  );
  candidatas.sort((a, b) => {
    if (a.aprendida !== b.aprendida) return a.aprendida ? 1 : -1;
    if (a.vistaEm === null && b.vistaEm !== null) return -1;
    if (a.vistaEm !== null && b.vistaEm === null) return 1;
    if (a.vistaEm !== null && b.vistaEm !== null && a.vistaEm !== b.vistaEm) {
      return a.vistaEm < b.vistaEm ? -1 : 1;
    }
    const ob = (ordemBloco.get(a.blocoId) ?? 0) - (ordemBloco.get(b.blocoId) ?? 0);
    if (ob !== 0) return ob;
    return a.ordem - b.ordem;
  });
  return candidatas.slice(0, n).map((s) => s.id);
}
