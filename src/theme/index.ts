import { useColorScheme } from 'react-native';

import type { Gesto } from '@/domain/types';

/**
 * Base visual (referência do dono): fundo cinza bem claro, cards brancos com cantos grandes
 * e sombra suave, ícones coloridos. Cada ação tem uma cor só, usada no app inteiro.
 */
const claro = {
  fundo: '#F4F4F6',
  superficie: '#FFFFFF',
  superficieAlta: '#EEEEF1',
  borda: '#E4E4E8',
  texto: '#2A2A2D',
  textoSuave: '#86868B',
  textoFraco: '#B3B3B8',
  destaque: '#2A2A2D',
  sobreDestaque: '#FFFFFF',
  perigo: '#E5484D',
  sombra: 'rgba(20, 20, 30, 0.07)',
  acoes: {
    cima: '#E0901A', // Hoje
    esquerda: '#2F4C8C', // Adiar
    direita: '#2E9E63', // Feito
    baixo: '#86868B', // Não hoje
  } satisfies Record<Gesto, string>,
};

const escuro: typeof claro = {
  fundo: '#000000',
  superficie: '#1C1C1E',
  superficieAlta: '#2C2C2E',
  borda: '#2E2E31',
  texto: '#F2F2F4',
  textoSuave: '#98989F',
  textoFraco: '#636366',
  destaque: '#F2F2F4',
  sobreDestaque: '#000000',
  perigo: '#FF6B6B',
  sombra: 'rgba(0, 0, 0, 0)',
  acoes: {
    cima: '#F2B04A',
    esquerda: '#7C9BE0',
    direita: '#5CC98E',
    baixo: '#98989F',
  },
};

export type Cores = typeof claro;

export const espaco = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const raio = { s: 8, m: 14, l: 24, card: 30 } as const;
export const fonte = {
  titulo: 28,
  subtitulo: 20,
  corpo: 17,
  pequeno: 15,
  legenda: 13,
} as const;

export function useCores(): Cores {
  return useColorScheme() === 'dark' ? escuro : claro;
}

export function coresDoEsquema(esquema: 'light' | 'dark'): Cores {
  return esquema === 'dark' ? escuro : claro;
}

/** Sombra suave dos cards brancos (some no escuro). */
export function sombraCard(c: Cores) {
  // boxShadow funciona nos dois sistemas (as props shadow* são só do iOS).
  return {
    boxShadow: c.sombra === 'rgba(0, 0, 0, 0)' ? 'none' : '0px 6px 18px rgba(20, 20, 30, 0.07)',
  } as const;
}
