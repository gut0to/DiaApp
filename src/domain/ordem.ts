/** Utilitários de ordenação manual (campo `ordem` numérico). */

export interface ComOrdem {
  id: string;
  ordem: number;
}

/** Ordem para um item novo no fim da lista. */
export function ordemNoFim(itens: readonly ComOrdem[]): number {
  return itens.reduce((max, i) => Math.max(max, i.ordem), 0) + 1;
}

/**
 * Move o item `id` para a posição `destino` (índice na lista ordenada)
 * e devolve todos os itens renumerados 1..n (só os que mudaram de ordem).
 */
export function mover<T extends ComOrdem>(itens: readonly T[], id: string, destino: number): T[] {
  const ordenados = [...itens].sort((a, b) => a.ordem - b.ordem);
  const de = ordenados.findIndex((i) => i.id === id);
  if (de < 0) return [];
  const [item] = ordenados.splice(de, 1);
  const para = Math.max(0, Math.min(destino, ordenados.length));
  ordenados.splice(para, 0, item);
  const alterados: T[] = [];
  ordenados.forEach((i, idx) => {
    const nova = idx + 1;
    if (i.ordem !== nova) alterados.push({ ...i, ordem: nova });
  });
  return alterados;
}
