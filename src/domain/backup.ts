import {
  aparenciaPadrao,
  type AcaoHistorico,
  type Bloco,
  type Config,
  type EstadoDoDia,
  type EventoHistorico,
  type ItemDoDia,
  type Origem,
  type StatusDoDia,
  type Subtarefa,
} from './types';

export const BACKUP_APP = 'desenrola';
export const BACKUP_VERSAO = 1;

export interface Backup {
  app: string;
  versao: number;
  exportadoEm: string;
  config: Config;
  blocos: Bloco[];
  subtarefas: Subtarefa[];
  estadoDoDia: EstadoDoDia | null;
  historico: EventoHistorico[];
}

export type ResultadoValidacao = { ok: true; backup: Backup } | { ok: false; erro: string };

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isStrOuNull = (v: unknown): v is string | null => v === null || typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

const STATUS: readonly StatusDoDia[] = ['pendente', 'hoje', 'adiado', 'feito', 'naoHoje'];
const ORIGENS: readonly Origem[] = ['rotina', 'sobra', 'pontual', 'naoHojeOntem', 'aprendizado'];
const ACOES: readonly AcaoHistorico[] = ['feito', 'hoje', 'adiado', 'naoHoje', 'visto', 'aprendida'];

/** Ícone e cor são opcionais no arquivo (backups anteriores não tinham). */
function validarBloco(v: unknown): v is Omit<Bloco, 'icone' | 'cor'> & Partial<Pick<Bloco, 'icone' | 'cor'>> {
  return (
    isObj(v) &&
    isStr(v.id) &&
    isStr(v.nome) &&
    (v.tipo === 'tarefa' || v.tipo === 'aprendizado') &&
    isNum(v.ordem) &&
    Array.isArray(v.diasSemana) &&
    v.diasSemana.every((d) => isNum(d) && d >= 0 && d <= 6) &&
    (v.icone === undefined || isStr(v.icone)) &&
    (v.cor === undefined || isStr(v.cor)) &&
    isStr(v.criadoEm)
  );
}

function validarSubtarefa(v: unknown): v is Subtarefa {
  return (
    isObj(v) &&
    isStr(v.id) &&
    isStr(v.blocoId) &&
    isStr(v.texto) &&
    isNum(v.ordem) &&
    isBool(v.rotina) &&
    isStrOuNull(v.dataMarcada) &&
    isStrOuNull(v.concluidaEm) &&
    isStrOuNull(v.significado) &&
    isStrOuNull(v.exemplo) &&
    isBool(v.aprendida) &&
    isStrOuNull(v.vistaEm) &&
    isStr(v.criadoEm)
  );
}

function validarItem(v: unknown): v is ItemDoDia {
  return (
    isObj(v) &&
    isStr(v.subtarefaId) &&
    STATUS.includes(v.status as StatusDoDia) &&
    ORIGENS.includes(v.origem as Origem) &&
    isStrOuNull(v.adiadoAte)
  );
}

function validarEstado(v: unknown): v is EstadoDoDia {
  return isObj(v) && isStr(v.dia) && isObj(v.itens) && Object.values(v.itens).every(validarItem);
}

function validarEvento(v: unknown): v is EventoHistorico {
  return (
    isObj(v) &&
    isStr(v.id) &&
    isStr(v.dia) &&
    isStr(v.em) &&
    ACOES.includes(v.acao as AcaoHistorico) &&
    isStr(v.subtarefaId) &&
    isStr(v.textoSnapshot) &&
    isStr(v.blocoNomeSnapshot)
  );
}

function validarConfig(v: unknown): v is Config {
  return (
    isObj(v) &&
    isStr(v.horarioAcordar) &&
    isNum(v.palavrasPorDia) &&
    isStr(v.horarioFimDaTarde) &&
    isBool(v.onboardingConcluido)
  );
}

export function validarBackup(dados: unknown): ResultadoValidacao {
  if (!isObj(dados)) return { ok: false, erro: 'O arquivo não é um backup válido.' };
  if (dados.app !== BACKUP_APP) return { ok: false, erro: 'Este arquivo não é um backup do Desenrola.' };
  if (!isNum(dados.versao)) return { ok: false, erro: 'Backup sem versão.' };
  if (dados.versao > BACKUP_VERSAO) {
    return {
      ok: false,
      erro: `Este backup é de uma versão mais nova do app (v${dados.versao}). Atualize o app para importar.`,
    };
  }
  if (!validarConfig(dados.config)) return { ok: false, erro: 'Configurações inválidas no backup.' };
  if (!Array.isArray(dados.blocos) || !dados.blocos.every(validarBloco)) {
    return { ok: false, erro: 'Blocos inválidos no backup.' };
  }
  if (!Array.isArray(dados.subtarefas) || !dados.subtarefas.every(validarSubtarefa)) {
    return { ok: false, erro: 'Subtarefas inválidas no backup.' };
  }
  const blocos: Bloco[] = dados.blocos.map((b) => ({ ...aparenciaPadrao(b.tipo), ...b }) as Bloco);
  const idsBlocos = new Set(blocos.map((b) => b.id));
  if (!(dados.subtarefas as Subtarefa[]).every((s) => idsBlocos.has(s.blocoId))) {
    return { ok: false, erro: 'Há subtarefas apontando para blocos inexistentes.' };
  }
  if (dados.estadoDoDia !== null && dados.estadoDoDia !== undefined && !validarEstado(dados.estadoDoDia)) {
    return { ok: false, erro: 'Estado do dia inválido no backup.' };
  }
  if (!Array.isArray(dados.historico) || !dados.historico.every(validarEvento)) {
    return { ok: false, erro: 'Histórico inválido no backup.' };
  }
  return {
    ok: true,
    backup: {
      app: BACKUP_APP,
      versao: dados.versao,
      exportadoEm: isStr(dados.exportadoEm) ? dados.exportadoEm : '',
      config: dados.config,
      blocos,
      subtarefas: dados.subtarefas as Subtarefa[],
      estadoDoDia: (dados.estadoDoDia as EstadoDoDia | undefined) ?? null,
      historico: dados.historico as EventoHistorico[],
    },
  };
}

export function resumoDoBackup(b: Backup): string {
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
  return [
    plural(b.blocos.length, 'bloco', 'blocos'),
    plural(b.subtarefas.length, 'subtarefa', 'subtarefas'),
    plural(b.historico.length, 'registro', 'registros'),
  ].join(', ');
}
