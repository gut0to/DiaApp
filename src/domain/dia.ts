import { VIRADA_HORA, type Bloco, type DiaISO } from './types';

function doisDigitos(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Formata a data local de `d` como 'YYYY-MM-DD'. */
export function formatarDia(d: Date): DiaISO {
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
}

/** Converte 'YYYY-MM-DD' para um Date local ao meio-dia (evita bordas de fuso). */
export function diaParaData(dia: DiaISO): Date {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(a, m - 1, d, 12, 0, 0, 0);
}

/** Dia lógico: o dia do app vira às 03:00. 02:59 de quarta ainda é terça. */
export function diaLogico(agora: Date): DiaISO {
  const d = new Date(agora.getTime());
  d.setHours(d.getHours() - VIRADA_HORA);
  return formatarDia(d);
}

/** Próximo 03:00 local estritamente depois de `agora`. */
export function proximaVirada(agora: Date): Date {
  const d = new Date(agora.getTime());
  d.setHours(VIRADA_HORA, 0, 0, 0);
  if (d.getTime() <= agora.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

/** 0=dom … 6=sáb do dia lógico. */
export function diaDaSemana(dia: DiaISO): number {
  return diaParaData(dia).getDay();
}

export function somarDias(dia: DiaISO, n: number): DiaISO {
  const d = diaParaData(dia);
  d.setDate(d.getDate() + n);
  return formatarDia(d);
}

export function blocoAtivoEm(bloco: Pick<Bloco, 'diasSemana'>, dow: number): boolean {
  return bloco.diasSemana.length === 0 || bloco.diasSemana.includes(dow);
}

/** 'HH:mm' -> { hora, minuto }. Valores inválidos viram 0. */
export function lerHorario(hhmm: string): { hora: number; minuto: number } {
  const [h, m] = hhmm.split(':').map(Number);
  return { hora: Number.isFinite(h) ? h : 0, minuto: Number.isFinite(m) ? m : 0 };
}

/** O instante de hoje (calendário local de `agora`) no horário 'HH:mm'. */
export function horarioDeHoje(agora: Date, hhmm: string): Date {
  const { hora, minuto } = lerHorario(hhmm);
  const d = new Date(agora.getTime());
  d.setHours(hora, minuto, 0, 0);
  return d;
}
