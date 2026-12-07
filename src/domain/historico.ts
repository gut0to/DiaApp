import type { DiaISO, EventoHistorico } from './types';

export interface ContagemDoDia {
  feitos: number;
  adiados: number;
  naoHoje: number;
  palavras: number;
}

export interface DiaDoHistorico {
  dia: DiaISO;
  contagem: ContagemDoDia;
  eventos: EventoHistorico[];
}

export function contarDia(eventos: readonly EventoHistorico[]): ContagemDoDia {
  const c: ContagemDoDia = { feitos: 0, adiados: 0, naoHoje: 0, palavras: 0 };
  for (const e of eventos) {
    if (e.acao === 'feito') c.feitos++;
    else if (e.acao === 'adiado') c.adiados++;
    else if (e.acao === 'naoHoje') c.naoHoje++;
    else if (['facil', 'medio', 'dificil', 'visto', 'aprendida'].includes(e.acao)) c.palavras++;
  }
  return c;
}

/** Agrupa eventos por dia (mais recente primeiro); eventos de cada dia em ordem cronológica. */
export function agruparPorDia(eventos: readonly EventoHistorico[]): DiaDoHistorico[] {
  const porDia = new Map<DiaISO, EventoHistorico[]>();
  for (const e of eventos) {
    const lista = porDia.get(e.dia);
    if (lista) lista.push(e);
    else porDia.set(e.dia, [e]);
  }
  return [...porDia.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([dia, evs]) => {
      const ordenados = [...evs].sort((a, b) => (a.em < b.em ? -1 : 1));
      return { dia, contagem: contarDia(ordenados), eventos: ordenados };
    });
}

/** Último evento "feito" do dia para a subtarefa (usado para desmarcar na lista Hoje). */
export function ultimoFeitoDoDia(
  eventos: readonly EventoHistorico[],
  subtarefaId: string,
  dia: DiaISO,
): EventoHistorico | null {
  let achado: EventoHistorico | null = null;
  for (const e of eventos) {
    if (e.subtarefaId === subtarefaId && e.dia === dia && e.acao === 'feito') {
      if (!achado || e.em > achado.em) achado = e;
    }
  }
  return achado;
}
