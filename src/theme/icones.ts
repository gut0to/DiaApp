import type { SFSymbol } from 'expo-symbols';

/** Ícones que o usuário pode escolher para um bloco (nomes SF Symbols; no Android viram Material, ver simbolos.ts). */
export const ICONES_BLOCO = [
  'tag',
  'applewatch',
  'target',
  'doc.text',
  'person',
  'person.2',
  'briefcase',
  'house',
  'cart',
  'heart',
  'book.closed',
  'star',
  'flag',
  'bolt',
  'phone',
  'envelope',
  'dollarsign.circle',
  'hammer',
  'car',
  'leaf',
  'graduationcap',
  'calendar',
  'checklist',
  'lightbulb',
  'map',
  'quote.bubble',
  'flame',
] as const satisfies readonly SFSymbol[];

export type IconeBloco = (typeof ICONES_BLOCO)[number];

/** Cores dos ícones: [claro, escuro]. */
export const CORES_BLOCO = {
  verde: ['#7E9A82', '#9DBBA1'],
  azul: ['#2F4C8C', '#7C9BE0'],
  vermelho: ['#E5484D', '#FF6B6B'],
  ciano: ['#1FB0CF', '#4FCBE6'],
  laranja: ['#EE8A2C', '#F5A957'],
  amarelo: ['#D9A70F', '#EBC345'],
  rosa: ['#DB5A97', '#EE86B6'],
  cinza: ['#86868B', '#98989F'],
} as const;

export type CorBloco = keyof typeof CORES_BLOCO;

export function iconeDoBloco(icone: string): IconeBloco {
  return (ICONES_BLOCO as readonly string[]).includes(icone) ? (icone as IconeBloco) : 'tag';
}

export function corDoBloco(cor: string, esquema: 'light' | 'dark'): string {
  const par = (CORES_BLOCO as Record<string, readonly [string, string]>)[cor] ?? CORES_BLOCO.verde;
  return esquema === 'dark' ? par[1] : par[0];
}
