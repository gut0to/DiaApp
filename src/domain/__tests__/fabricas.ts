import { CONFIG_PADRAO, type Bloco, type Config, type Subtarefa } from '../types';

let seq = 0;
const novoId = (p: string) => `${p}${++seq}`;

export function bloco(p: Partial<Bloco> = {}): Bloco {
  return {
    id: p.id ?? novoId('b'),
    nome: p.nome ?? 'Bloco',
    tipo: p.tipo ?? 'tarefa',
    ordem: p.ordem ?? 1,
    diasSemana: p.diasSemana ?? [],
    icone: p.icone ?? 'tag',
    cor: p.cor ?? 'verde',
    rotinaPadrao: p.rotinaPadrao ?? false,
    dataPadrao: p.dataPadrao ?? false,
    criadoEm: '2026-01-01T00:00:00.000Z',
  };
}

export function sub(blocoId: string, p: Partial<Subtarefa> = {}): Subtarefa {
  return {
    id: p.id ?? novoId('s'),
    blocoId,
    texto: p.texto ?? 'Tarefa',
    ordem: p.ordem ?? 1,
    rotina: p.rotina ?? false,
    dataMarcada: p.dataMarcada ?? null,
    concluidaEm: p.concluidaEm ?? null,
    significado: p.significado ?? null,
    exemplo: p.exemplo ?? null,
    vistaEm: p.vistaEm ?? null,
    intervaloDias: p.intervaloDias ?? 0,
    proximaRevisao: p.proximaRevisao ?? null,
    criadoEm: '2026-01-01T00:00:00.000Z',
  };
}

export const config = (p: Partial<Config> = {}): Config => ({ ...CONFIG_PADRAO, ...p });

/** Data local (mês 1-12). Independe do fuso da máquina. */
export const em = (ano: number, mes: number, dia: number, h = 12, m = 0) =>
  new Date(ano, mes - 1, dia, h, m, 0, 0);
