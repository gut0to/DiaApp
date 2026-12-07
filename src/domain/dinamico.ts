import type { Bloco, EstadoDoDia, EventoHistorico, Subtarefa } from './types';

export interface GrupoDinamico {
  bloco: Bloco;
  itens: { sub: Subtarefa; feito: boolean }[];
}

/**
 * Lista Dinâmico: o que foi jogado pra cima hoje, agrupado por bloco (na ordem da Home).
 * Itens feitos continuam aparecendo (riscados) se chegaram à lista por um ⬆️ de hoje,
 * para que tocar de novo desfaça. Pendentes antes dos feitos; depois, a ordem do bloco.
 */
export function listaDinamico(
  estado: EstadoDoDia,
  blocos: readonly Bloco[],
  subtarefas: readonly Subtarefa[],
  eventosDoDia: readonly EventoHistorico[],
): { pendentes: number; grupos: GrupoDinamico[] } {
  const foramPraLista = new Set(eventosDoDia.filter((e) => e.acao === 'hoje').map((e) => e.subtarefaId));
  const subPorId = new Map(subtarefas.map((s) => [s.id, s]));
  const porBloco = new Map<string, GrupoDinamico['itens']>();
  let pendentes = 0;
  for (const item of Object.values(estado.itens)) {
    const naLista = item.status === 'hoje';
    const feito = item.status === 'feito' && foramPraLista.has(item.subtarefaId);
    if (!naLista && !feito) continue;
    const sub = subPorId.get(item.subtarefaId);
    if (!sub) continue;
    if (naLista) pendentes++;
    const lista = porBloco.get(sub.blocoId) ?? [];
    lista.push({ sub, feito });
    porBloco.set(sub.blocoId, lista);
  }
  const grupos = [...blocos]
    .sort((a, b) => a.ordem - b.ordem)
    .filter((b) => porBloco.has(b.id))
    .map((bloco) => ({
      bloco,
      itens: (porBloco.get(bloco.id) ?? []).sort(
        (a, b) => Number(a.feito) - Number(b.feito) || a.sub.ordem - b.sub.ordem,
      ),
    }));
  return { pendentes, grupos };
}
