import { somarDias } from './dia';
import {
  aparenciaPadrao,
  horarioValido,
  limitarPalavrasPorDia,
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
/** v2: tipo frase, rotina/data padrão do bloco, repetição espaçada. Importa v1 também. */
export const BACKUP_VERSAO = 2;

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
const ORIGENS: readonly Origem[] = ['rotina', 'sobra', 'pontual', 'naoHojeOntem', 'aprendizado', 'revisao'];
const ACOES: readonly AcaoHistorico[] = ['feito', 'hoje', 'adiado', 'naoHoje', 'facil', 'medio', 'dificil', 'visto', 'aprendida'];

type CamposNovosBloco = 'icone' | 'cor' | 'rotinaPadrao' | 'dataPadrao';
type BlocoDoArquivo = Omit<Bloco, CamposNovosBloco> & Partial<Pick<Bloco, CamposNovosBloco>>;

/** Ícone, cor e padrões são opcionais no arquivo (backups anteriores não tinham). */
function validarBloco(v: unknown): v is BlocoDoArquivo {
  return (
    isObj(v) &&
    isStr(v.id) &&
    isStr(v.nome) &&
    (v.tipo === 'tarefa' || v.tipo === 'aprendizado' || v.tipo === 'frase') &&
    isNum(v.ordem) &&
    Array.isArray(v.diasSemana) &&
    v.diasSemana.every((d) => isNum(d) && d >= 0 && d <= 6) &&
    (v.icone === undefined || isStr(v.icone)) &&
    (v.cor === undefined || isStr(v.cor)) &&
    (v.rotinaPadrao === undefined || isBool(v.rotinaPadrao)) &&
    (v.dataPadrao === undefined || isBool(v.dataPadrao)) &&
    isStr(v.criadoEm)
  );
}

type SubtarefaDoArquivo = Omit<Subtarefa, 'intervaloDias' | 'proximaRevisao'> &
  Partial<Pick<Subtarefa, 'intervaloDias' | 'proximaRevisao'>> & { aprendida?: boolean };

/** Backup v1 tinha `aprendida` e não tinha a repetição espaçada. */
function validarSubtarefa(v: unknown): v is SubtarefaDoArquivo {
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
    (v.aprendida === undefined || isBool(v.aprendida)) &&
    isStrOuNull(v.vistaEm) &&
    (v.intervaloDias === undefined || isNum(v.intervaloDias)) &&
    (v.proximaRevisao === undefined || isStrOuNull(v.proximaRevisao)) &&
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

function validarConfig(v: unknown): v is Omit<Config, 'blocosSemeados'> & Partial<Pick<Config, 'blocosSemeados'>> {
  return (
    isObj(v) &&
    isStr(v.horarioAcordar) &&
    horarioValido(v.horarioAcordar) &&
    isNum(v.palavrasPorDia) &&
    isStr(v.horarioFimDaTarde) &&
    horarioValido(v.horarioFimDaTarde) &&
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
  const blocos: Bloco[] = (dados.blocos as BlocoDoArquivo[]).map((b) => ({
    ...aparenciaPadrao(b.tipo),
    rotinaPadrao: false,
    dataPadrao: false,
    ...b,
  }));
  const subtarefas: Subtarefa[] = (dados.subtarefas as SubtarefaDoArquivo[]).map(converterSubtarefa);
  const idsBlocos = new Set(blocos.map((b) => b.id));
  if (!subtarefas.every((s) => idsBlocos.has(s.blocoId))) {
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
      // Restaurar nunca recria os blocos iniciais.
      config: { ...dados.config, palavrasPorDia: limitarPalavrasPorDia(dados.config.palavrasPorDia), blocosSemeados: true },
      blocos,
      subtarefas,
      estadoDoDia: (dados.estadoDoDia as EstadoDoDia | undefined) ?? null,
      historico: dados.historico as EventoHistorico[],
    },
  };
}

const DATA_ISO = /^\d{4}-\d{2}-\d{2}/;

/** Converte a subtarefa do arquivo para o formato atual (v1 → repetição espaçada). */
function converterSubtarefa(s: SubtarefaDoArquivo): Subtarefa {
  const { aprendida, ...resto } = s;
  if (s.intervaloDias !== undefined && s.proximaRevisao !== undefined) {
    return { ...resto, intervaloDias: s.intervaloDias, proximaRevisao: s.proximaRevisao };
  }
  // Sem vistaEm, a palavra marcada "Já aprendi" no editor conta a partir de quando foi criada.
  const base = s.vistaEm ?? (aprendida && DATA_ISO.test(s.criadoEm) ? s.criadoEm : null);
  if (base === null) return { ...resto, intervaloDias: 0, proximaRevisao: null };
  const intervalo = aprendida ? 7 : 1;
  return { ...resto, intervaloDias: intervalo, proximaRevisao: somarDias(base.slice(0, 10), intervalo) };
}

export function resumoDoBackup(b: Backup): string {
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
  return [
    plural(b.blocos.length, 'bloco', 'blocos'),
    plural(b.subtarefas.length, 'subtarefa', 'subtarefas'),
    plural(b.historico.length, 'registro', 'registros'),
  ].join(', ');
}
