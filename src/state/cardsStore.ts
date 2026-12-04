import { create } from 'zustand';

import {
  desfazer as tirarDesfazer,
  PILHAS_VAZIAS,
  refazer as tirarRefazer,
  registrarPasso,
  type Pilhas,
} from '@/domain/desfazer';
import type { Gesto } from '@/domain/types';

import { useApp } from './appStore';

/**
 * Sessão da tela de cards. Só vive enquanto a tela está aberta (R22):
 * pilhas de desfazer/refazer, cards pulados pelo "Próximo bloco" e o card devolvido pelo desfazer.
 */
interface CardsState {
  pilhas: Pilhas;
  /** Ids pulados nesta passagem (continuam pendentes). */
  pulados: string[];
  /** Card que o desfazer devolveu para a frente. */
  frente: string | null;
  ocupado: boolean;

  abrir(): void;
  fechar(): void;
  decidir(subtarefaId: string, gesto: Gesto): Promise<void>;
  desfazer(): Promise<void>;
  refazer(): Promise<void>;
  pularBloco(idsDoBloco: string[]): void;
  recomecar(): void;
  /** Card em edição volta para a frente quando a edição terminar. */
  trazerParaFrente(subtarefaId: string): void;
  /** Mudou de bloco: entra na ordem do bloco novo, sem furar a fila. */
  soltarFrente(subtarefaId: string): void;
}

/** Passos de um dia que já virou não podem ser desfeitos (o estado do dia foi recriado). */
function diaVirou(pilhas: Pilhas): boolean {
  const hoje = useApp.getState().estado.dia;
  return [...pilhas.desfazer, ...pilhas.refazer].some((p) => p.evento !== null && p.evento.dia !== hoje);
}

export const useCards = create<CardsState>()((set, get) => ({
  pilhas: PILHAS_VAZIAS,
  pulados: [],
  frente: null,
  ocupado: false,

  abrir() {
    set({ pilhas: PILHAS_VAZIAS, pulados: [], frente: null, ocupado: false });
  },

  fechar() {
    set({ pilhas: PILHAS_VAZIAS, pulados: [], frente: null, ocupado: false });
  },

  async decidir(subtarefaId, gesto) {
    if (get().ocupado) return;
    set({ ocupado: true });
    try {
      const passo = await useApp.getState().decidir(subtarefaId, gesto);
      if (passo) {
        set({
          pilhas: registrarPasso(get().pilhas, passo),
          frente: get().frente === subtarefaId ? null : get().frente,
        });
      }
    } finally {
      set({ ocupado: false });
    }
  },

  async desfazer() {
    if (get().ocupado) return;
    if (diaVirou(get().pilhas)) {
      set({ pilhas: PILHAS_VAZIAS });
      return;
    }
    const r = tirarDesfazer(get().pilhas);
    if (!r) return;
    set({ ocupado: true });
    try {
      await useApp.getState().aplicarPasso(r.passo, 'antes');
      const id = r.passo.antes.item.subtarefaId;
      set({ pilhas: r.pilhas, frente: id, pulados: get().pulados.filter((p) => p !== id) });
    } finally {
      set({ ocupado: false });
    }
  },

  async refazer() {
    if (get().ocupado) return;
    if (diaVirou(get().pilhas)) {
      set({ pilhas: PILHAS_VAZIAS });
      return;
    }
    const r = tirarRefazer(get().pilhas);
    if (!r) return;
    set({ ocupado: true });
    try {
      await useApp.getState().aplicarPasso(r.passo, 'depois');
      const id = r.passo.depois.item.subtarefaId;
      set({ pilhas: r.pilhas, frente: get().frente === id ? null : get().frente });
    } finally {
      set({ ocupado: false });
    }
  },

  pularBloco(idsDoBloco) {
    const pulados = new Set(get().pulados);
    for (const id of idsDoBloco) pulados.add(id);
    const frente = get().frente;
    set({ pulados: [...pulados], frente: frente && pulados.has(frente) ? null : frente });
  },

  recomecar() {
    set({ pulados: [], frente: null });
  },

  trazerParaFrente(subtarefaId) {
    set({ frente: subtarefaId, pulados: get().pulados.filter((p) => p !== subtarefaId) });
  },

  soltarFrente(subtarefaId) {
    if (get().frente === subtarefaId) set({ frente: null });
  },
}));
