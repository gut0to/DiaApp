import type { ResultadoAcao } from './acoes';
import type { Efeito, EstadoDoDia, EventoHistorico, ItemDoDia, Subtarefa } from './types';

export interface Passo {
  antes: { item: ItemDoDia; subtarefa: Subtarefa };
  depois: { item: ItemDoDia; subtarefa: Subtarefa };
  evento: EventoHistorico | null;
  efeitos: Efeito[];
}

export interface Pilhas {
  desfazer: Passo[];
  refazer: Passo[];
}

export const PILHAS_VAZIAS: Pilhas = { desfazer: [], refazer: [] };

export function passoDoResultado(r: ResultadoAcao): Passo {
  return {
    antes: { item: r.itemAntes, subtarefa: r.subtarefaAntes },
    depois: { item: r.itemDepois, subtarefa: r.subtarefa },
    evento: r.evento,
    efeitos: r.efeitos,
  };
}

/** Gesto novo: empilha em desfazer e limpa refazer. */
export function registrarPasso(pilhas: Pilhas, passo: Passo): Pilhas {
  return { desfazer: [...pilhas.desfazer, passo], refazer: [] };
}

export function podeDesfazer(p: Pilhas): boolean {
  return p.desfazer.length > 0;
}

export function podeRefazer(p: Pilhas): boolean {
  return p.refazer.length > 0;
}

/** Tira o último passo de desfazer e o move para refazer. */
export function desfazer(pilhas: Pilhas): { pilhas: Pilhas; passo: Passo } | null {
  const passo = pilhas.desfazer[pilhas.desfazer.length - 1];
  if (!passo) return null;
  return {
    passo,
    pilhas: { desfazer: pilhas.desfazer.slice(0, -1), refazer: [...pilhas.refazer, passo] },
  };
}

/** Tira o último passo de refazer e o devolve para desfazer. */
export function refazer(pilhas: Pilhas): { pilhas: Pilhas; passo: Passo } | null {
  const passo = pilhas.refazer[pilhas.refazer.length - 1];
  if (!passo) return null;
  return {
    passo,
    pilhas: { desfazer: [...pilhas.desfazer, passo], refazer: pilhas.refazer.slice(0, -1) },
  };
}

/** Grava um lado do passo (antes ou depois) no estado do dia. */
export function aplicarLado(estado: EstadoDoDia, passo: Passo, lado: 'antes' | 'depois'): EstadoDoDia {
  const { item } = passo[lado];
  return { ...estado, itens: { ...estado.itens, [item.subtarefaId]: item } };
}

/**
 * Subtarefa ao desfazer/refazer: só os campos que um gesto muda voltam ao valor do passo.
 * O resto (texto, bloco, ordem, rotina…) fica como está, para não apagar edições feitas depois.
 */
export function aplicarCamposDoGesto(atual: Subtarefa, doPasso: Subtarefa): Subtarefa {
  return {
    ...atual,
    concluidaEm: doPasso.concluidaEm,
    vistaEm: doPasso.vistaEm,
    intervaloDias: doPasso.intervaloDias,
    proximaRevisao: doPasso.proximaRevisao,
  };
}

/** Efeitos que desfazem os efeitos do passo (ordem inversa). */
export function efeitosInversos(efeitos: Efeito[], agora: Date): Efeito[] {
  const inv: Efeito[] = [];
  for (const e of [...efeitos].reverse()) {
    if (e.tipo === 'agendarAdiado') {
      inv.push({ tipo: 'cancelarAdiado', subtarefaId: e.subtarefaId, texto: e.texto, em: e.em });
    } else if (e.tipo === 'cancelarAdiado') {
      if (e.em !== null && new Date(e.em).getTime() > agora.getTime()) {
        inv.push({ tipo: 'agendarAdiado', subtarefaId: e.subtarefaId, texto: e.texto, em: e.em });
      }
    } else {
      inv.push(e);
    }
  }
  return inv;
}
