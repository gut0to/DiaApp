import type { Bloco, TipoBloco } from './types';

export interface SementeBloco {
  nome: string;
  tipo: TipoBloco;
  icone: string;
  cor: string;
  rotinaPadrao?: boolean;
  dataPadrao?: boolean;
  /** Textos iniciais (só o bloco Frases vem preenchido). */
  itens?: readonly string[];
}

/** Frases curtas que já vêm no bloco Frases (editáveis e apagáveis). */
export const FRASES_INICIAIS: readonly string[] = [
  'Feito é melhor que perfeito.',
  'Um passo de cada vez ainda é andar.',
  'Comece pelo que dá para começar agora.',
  'Hoje conta. Amanhã é outro card.',
  'Pouco todo dia vira muito.',
  'Decidir também é fazer.',
  'O difícil fica menor depois que começa.',
  'Escolha uma coisa e termine.',
  'Disciplina é lembrar do que você quer.',
  'Não precisa estar pronto para começar.',
  'Menos lista, mais feito.',
  'O que não é pra hoje pode esperar sem culpa.',
  'Foco é dizer não para o resto.',
  'Cinco minutos já tiram do zero.',
  'Constância ganha de intensidade.',
  'Termine o dia mais leve do que começou.',
  'Faça o importante antes do urgente gritar.',
  'Seu ritmo é o ritmo certo.',
  'Pequenas vitórias também são vitórias.',
  'Respira. Escolhe. Faz.',
  'O progresso mora na repetição.',
  'Hoje é dia de tirar algo do caminho.',
  'Ninguém faz tudo; faça o que importa.',
  'Começar mal ainda é começar.',
  'Cada card resolvido abre espaço.',
  'Você não precisa de motivação, precisa do primeiro passo.',
  'Simplifique até caber no dia.',
  'Organizado não é perfeito, é claro.',
  'Descansar também está na lista.',
  'Amanhã você agradece o que fez hoje.',
];

/** Blocos que o app cria na primeira abertura (D32). Todos de tarefa, menos Frases e Aprendizado. */
export const SEMENTES: readonly SementeBloco[] = [
  { nome: 'Rotina', tipo: 'tarefa', icone: 'checklist', cor: 'verde', rotinaPadrao: true },
  { nome: 'Rota', tipo: 'tarefa', icone: 'map', cor: 'ciano' },
  { nome: 'Frases', tipo: 'frase', icone: 'quote.bubble', cor: 'amarelo', itens: FRASES_INICIAIS },
  { nome: 'Agenda', tipo: 'tarefa', icone: 'calendar', cor: 'vermelho', dataPadrao: true },
  { nome: 'BIGDEAL', tipo: 'tarefa', icone: 'flame', cor: 'laranja' },
  { nome: 'Junior', tipo: 'tarefa', icone: 'person', cor: 'azul' },
  { nome: 'Duda', tipo: 'tarefa', icone: 'person', cor: 'rosa' },
  { nome: 'Kelly', tipo: 'tarefa', icone: 'person', cor: 'vermelho' },
  { nome: 'Projetos', tipo: 'tarefa', icone: 'briefcase', cor: 'azul' },
  { nome: 'Casa', tipo: 'tarefa', icone: 'house', cor: 'verde' },
  { nome: 'Financeiro', tipo: 'tarefa', icone: 'dollarsign.circle', cor: 'amarelo' },
  { nome: 'Aprendizado', tipo: 'aprendizado', icone: 'graduationcap', cor: 'azul' },
];

const chave = (nome: string) => nome.trim().toLocaleLowerCase('pt-BR');

/** Sementes cujo nome ainda não existe (comparação sem diferenciar maiúsculas). */
export function sementesQueFaltam(blocos: readonly Pick<Bloco, 'nome'>[]): SementeBloco[] {
  const existentes = new Set(blocos.map((b) => chave(b.nome)));
  return SEMENTES.filter((s) => !existentes.has(chave(s.nome)));
}
