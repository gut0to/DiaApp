import { useColorScheme } from 'react-native';

import type { Gesto } from '@/domain/types';

/**
 * Paleta calma, de papel e tinta. Cada ação tem uma cor só, usada no app inteiro.
 */
const claro = {
  fundo: '#F4F1EA',
  superficie: '#FFFDF8',
  superficieAlta: '#ECE7DC',
  borda: '#DDD6C8',
  texto: '#1F1C17',
  textoSuave: '#6B655A',
  textoFraco: '#9A9384',
  destaque: '#1F1C17',
  sobreDestaque: '#FFFDF8',
  perigo: '#B3412E',
  acoes: {
    cima: '#C27C0E', // Hoje
    esquerda: '#3F6E9E', // Adiar
    direita: '#2F7D4F', // Feito
    baixo: '#8A7F72', // Não hoje
  } satisfies Record<Gesto, string>,
};

const escuro: typeof claro = {
  fundo: '#151412',
  superficie: '#201E1B',
  superficieAlta: '#2B2925',
  borda: '#38352F',
  texto: '#F2EEE6',
  textoSuave: '#B2AB9E',
  textoFraco: '#7E786D',
  destaque: '#F2EEE6',
  sobreDestaque: '#151412',
  perigo: '#E0705C',
  acoes: {
    cima: '#E2A23B',
    esquerda: '#7FA6D1',
    direita: '#62B587',
    baixo: '#A89E91',
  },
};

export type Cores = typeof claro;

export const espaco = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const raio = { s: 8, m: 12, l: 20, card: 28 } as const;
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
