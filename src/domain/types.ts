export type Id = string;
/** Dia lógico 'YYYY-MM-DD' (vira às 03:00). */
export type DiaISO = string;
/** Instante absoluto: `new Date().toISOString()`. */
export type InstanteISO = string;

/** tarefa: vira card. aprendizado: palavras com repetição espaçada. frase: frase do dia (nunca vira card). */
export type TipoBloco = 'tarefa' | 'aprendizado' | 'frase';

export interface Bloco {
  id: Id;
  nome: string;
  tipo: TipoBloco;
  /** Posição na Home (arrastável). */
  ordem: number;
  /** 0=dom … 6=sáb. Vazio = todos os dias. */
  diasSemana: number[];
  /** Nome do ícone (catálogo em src/theme/icones.ts). */
  icone: string;
  /** Chave da cor do ícone (catálogo em src/theme/icones.ts). */
  cor: string;
  /** Subtarefas novas já nascem com rotina = sim (ex.: bloco Rotina). */
  rotinaPadrao: boolean;
  /** A data da subtarefa aparece ligada por padrão (ex.: bloco Agenda). */
  dataPadrao: boolean;
  criadoEm: InstanteISO;
}

/** Ícone e cor padrão de um bloco novo (ou vindo de backup antigo). */
export function aparenciaPadrao(tipo: TipoBloco): { icone: string; cor: string } {
  if (tipo === 'aprendizado') return { icone: 'book.closed', cor: 'azul' };
  if (tipo === 'frase') return { icone: 'quote.bubble', cor: 'amarelo' };
  return { icone: 'tag', cor: 'verde' };
}

export interface Subtarefa {
  id: Id;
  blocoId: Id;
  /** Tarefa: descrição. Aprendizado: a palavra. */
  texto: string;
  /** Posição dentro do bloco (arrastável). */
  ordem: number;
  /** Só faz sentido em bloco de tarefa. */
  rotina: boolean;
  /** Pontual: só aparece a partir desse dia. */
  dataMarcada: DiaISO | null;
  /** Pontual resolvida: sai das listas. */
  concluidaEm: InstanteISO | null;
  significado: string | null;
  exemplo: string | null;
  /** Palavra: último dia em que foi respondida. */
  vistaEm: InstanteISO | null;
  /** Palavra: intervalo atual da repetição espaçada, em dias (0 = nunca vista). */
  intervaloDias: number;
  /** Palavra: dia em que volta para revisão (null = nova, nunca vista). */
  proximaRevisao: DiaISO | null;
  criadoEm: InstanteISO;
}

export type StatusDoDia = 'pendente' | 'hoje' | 'adiado' | 'feito' | 'naoHoje';

/** `aprendizado` = palavra nova do dia; `revisao` = palavra que venceu hoje. */
export type Origem = 'rotina' | 'sobra' | 'pontual' | 'naoHojeOntem' | 'aprendizado' | 'revisao';

export interface ItemDoDia {
  subtarefaId: Id;
  status: StatusDoDia;
  origem: Origem;
  adiadoAte: InstanteISO | null;
}

export interface EstadoDoDia {
  dia: DiaISO;
  itens: Record<Id, ItemDoDia>;
}

/** `visto` e `aprendida` só existem em históricos antigos (antes de Fácil/Médio/Difícil). */
export type AcaoHistorico =
  | 'feito'
  | 'hoje'
  | 'adiado'
  | 'naoHoje'
  | 'facil'
  | 'medio'
  | 'dificil'
  | 'visto'
  | 'aprendida';

export interface EventoHistorico {
  id: Id;
  dia: DiaISO;
  em: InstanteISO;
  acao: AcaoHistorico;
  subtarefaId: Id;
  textoSnapshot: string;
  blocoNomeSnapshot: string;
}

export interface Config {
  /** 'HH:mm' */
  horarioAcordar: string;
  /** Palavras NOVAS por dia (as revisões vencidas entram todas). */
  palavrasPorDia: number;
  /** 'HH:mm' */
  horarioFimDaTarde: string;
  onboardingConcluido: boolean;
  /** Os blocos iniciais já foram criados (uma vez só; apagar um não o recria). */
  blocosSemeados: boolean;
}

export type Gesto = 'cima' | 'esquerda' | 'direita' | 'baixo';

/** Efeitos colaterais que a camada de fora do domínio executa (notificações). */
export type Efeito =
  | { tipo: 'agendarAdiado'; subtarefaId: Id; texto: string; em: InstanteISO }
  | { tipo: 'cancelarAdiado'; subtarefaId: Id; texto: string; em: InstanteISO | null }
  | { tipo: 'reavaliarFimDaTarde' };

export const ADIAR_MINUTOS = 120;
export const VIRADA_HORA = 3;

/** Palavras novas por dia: inteiro de 0 a 50. */
export function limitarPalavrasPorDia(n: number): number {
  return Math.max(0, Math.min(50, Math.round(n)));
}

/** 'HH:mm' válido (00:00–23:59). */
export function horarioValido(v: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

export const CONFIG_PADRAO: Config = {
  horarioAcordar: '07:00',
  palavrasPorDia: 5,
  horarioFimDaTarde: '18:00',
  onboardingConcluido: false,
  blocosSemeados: false,
};

/** Item do dia que é palavra (nova ou revisão). */
export function ehPalavra(origem: Origem): boolean {
  return origem === 'aprendizado' || origem === 'revisao';
}
