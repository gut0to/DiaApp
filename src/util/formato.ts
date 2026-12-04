import { diaParaData } from '@/domain/dia';
import type { DiaISO } from '@/domain/types';

export const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;
export const DIAS_LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;
const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;

/** "qua, 3 dez" */
export function diaCurto(dia: DiaISO): string {
  const d = diaParaData(dia);
  return `${DIAS_CURTOS[d.getDay()]}, ${d.getDate()} ${MESES[d.getMonth()]}`;
}

/** "quarta, 3 de dez" */
export function diaLongo(dia: DiaISO): string {
  const d = diaParaData(dia);
  return `${DIAS_LONGOS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/** "15:40" no fuso do aparelho. */
export function hora(instante: string | Date): string {
  const d = typeof instante === 'string' ? new Date(instante) : instante;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Rótulo dos dias ativos de um bloco: "todo dia", "seg–sex", "fim de semana", "seg, qua". */
export function rotuloDias(dias: number[]): string {
  const s = [...new Set(dias)].sort((a, b) => a - b);
  if (s.length === 0 || s.length === 7) return 'todo dia';
  if (s.join() === '1,2,3,4,5') return 'seg–sex';
  if (s.join() === '0,6') return 'fim de semana';
  return s.map((d) => DIAS_CURTOS[d]).join(', ');
}

export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

/** Rótulo de data marcada relativo a hoje: "amanhã", "qui 5", "12/01". */
export function rotuloData(dia: DiaISO, hoje: DiaISO): string {
  if (dia === hoje) return 'hoje';
  const d = diaParaData(dia);
  const h = diaParaData(hoje);
  const diff = Math.round((d.getTime() - h.getTime()) / 86_400_000);
  if (diff === 1) return 'amanhã';
  if (diff > 1 && diff < 7) return `${DIAS_CURTOS[d.getDay()]} ${d.getDate()}`;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
