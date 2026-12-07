import { useMemo } from 'react';

import {
  adiadoVencido,
  montarFila,
  proximosAdiados,
  puladosDoDia,
  subtarefasPuladas,
  type CardDaFila,
} from '@/domain/fila';
import { fraseDoDia } from '@/domain/frases';
import type { Bloco, Subtarefa } from '@/domain/types';

import { useApp } from './appStore';

/** Fila do dia derivada do estado atual. */
export function useFila(agora: Date): CardDaFila[] {
  const estado = useApp((s) => s.estado);
  const blocos = useApp((s) => s.blocos);
  const subtarefas = useApp((s) => s.subtarefas);
  const pulados = useApp((s) => s.pulados);
  return useMemo(
    () => (estado.dia ? montarFila(estado, blocos, subtarefas, agora, puladosDoDia(pulados, estado.dia)) : []),
    [estado, blocos, subtarefas, agora, pulados],
  );
}

/** O bloco foi pulado hoje? */
export function useBlocoPuladoHoje(blocoId: string): boolean {
  return useApp((s) => puladosDoDia(s.pulados, s.estado.dia).has(blocoId));
}

export function useProximosAdiados(agora: Date): string[] {
  const estado = useApp((s) => s.estado);
  const subtarefas = useApp((s) => s.subtarefas);
  const pulados = useApp((s) => s.pulados);
  return useMemo(
    () => proximosAdiados(estado, agora, subtarefasPuladas(subtarefas, puladosDoDia(pulados, estado.dia))),
    [estado, agora, subtarefas, pulados],
  );
}

/** Progresso do bloco no dia: quantos itens do bloco já foram decididos / total do bloco hoje. */
export function progressoDoBloco(
  blocoId: string,
  itens: ReturnType<typeof useApp.getState>['estado']['itens'],
  subtarefas: Subtarefa[],
  agora: Date,
): { posicao: number; total: number } {
  const doBloco = new Set(subtarefas.filter((s) => s.blocoId === blocoId).map((s) => s.id));
  let total = 0;
  let decididos = 0;
  for (const item of Object.values(itens)) {
    if (!doBloco.has(item.subtarefaId)) continue;
    total++;
    if (item.status !== 'pendente' && !adiadoVencido(item, agora)) decididos++;
  }
  return { posicao: Math.min(decididos + 1, Math.max(total, 1)), total: Math.max(total, 1) };
}

export function useBloco(id: string | undefined): Bloco | undefined {
  return useApp((s) => s.blocos.find((b) => b.id === id));
}

export function useSubtarefasDoBloco(blocoId: string | undefined): Subtarefa[] {
  const subtarefas = useApp((s) => s.subtarefas);
  return useMemo(
    () => subtarefas.filter((s) => s.blocoId === blocoId).sort((a, b) => a.ordem - b.ordem),
    [subtarefas, blocoId],
  );
}

/** A frase do dia (blocos do tipo "frase"), ou null se não houver nenhuma. */
export function useFraseDoDia(): string | null {
  const blocos = useApp((s) => s.blocos);
  const subtarefas = useApp((s) => s.subtarefas);
  const dia = useApp((s) => s.estado.dia);
  return useMemo(() => fraseDoDia(blocos, subtarefas, dia)?.texto ?? null, [blocos, subtarefas, dia]);
}
