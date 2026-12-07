import { blocoAtivoEm, diaDaSemana } from './dia';
import type { Bloco, DiaISO, EstadoDoDia, Id, InstanteISO, ItemDoDia, Origem, Subtarefa } from './types';

export interface CardDaFila {
  subtarefa: Subtarefa;
  bloco: Bloco;
  item: ItemDoDia;
  /** Adiado que já venceu e voltou ao topo. */
  voltouDoAdiamento: boolean;
}

const GRUPO_ORIGEM: Record<Origem, number> = {
  rotina: 0,
  sobra: 1,
  pontual: 2,
  naoHojeOntem: 3,
  revisao: 4,
  aprendizado: 5,
};

/** Blocos que o usuário pulou num dia ("Pular bloco hoje"). Amanhã voltam normais. */
export interface BlocosPulados {
  dia: DiaISO;
  ids: Id[];
}

/** Ids dos blocos pulados que valem para o dia `dia` (de outro dia = nenhum). */
export function puladosDoDia(pulados: BlocosPulados | null, dia: DiaISO): ReadonlySet<Id> {
  return new Set(pulados && pulados.dia === dia ? pulados.ids : []);
}

/** Liga/desliga o pulo de um bloco no dia (começa do zero se o salvo for de outro dia). */
export function alternarPulo(pulados: BlocosPulados | null, dia: DiaISO, blocoId: Id, pular: boolean): BlocosPulados {
  const atuais = [...puladosDoDia(pulados, dia)].filter((id) => id !== blocoId);
  return { dia, ids: pular ? [...atuais, blocoId] : atuais };
}

/** Ids das subtarefas que pertencem aos blocos pulados hoje. */
export function subtarefasPuladas(subtarefas: readonly Subtarefa[], blocosPulados: ReadonlySet<Id>): ReadonlySet<Id> {
  return new Set(subtarefas.filter((s) => blocosPulados.has(s.blocoId)).map((s) => s.id));
}

export function adiadoVencido(item: ItemDoDia, agora: Date): boolean {
  return (
    item.status === 'adiado' &&
    item.adiadoAte !== null &&
    new Date(item.adiadoAte).getTime() <= agora.getTime()
  );
}

/**
 * Fila de cards do dia (derivada; nunca salva).
 * 1. Adiados vencidos (por adiadoAte) → 2. blocos de tarefa ativos, bloco por bloco
 * (rotina > sobra > pontual > não hoje de ontem) → 3. blocos de aprendizado, sempre no fim.
 * Blocos em `pulados` ficam de fora hoje (os itens continuam pendentes e viram normalmente).
 */
export function montarFila(
  estado: EstadoDoDia,
  blocos: Bloco[],
  subtarefas: Subtarefa[],
  agora: Date,
  pulados: ReadonlySet<Id> = new Set(),
): CardDaFila[] {
  const dow = diaDaSemana(estado.dia);
  const blocoPorId = new Map(blocos.filter((b) => !pulados.has(b.id)).map((b) => [b.id, b]));
  const subPorId = new Map(subtarefas.map((s) => [s.id, s]));
  const fila: CardDaFila[] = [];
  const vistos = new Set<string>();

  const itens = Object.values(estado.itens);

  // 1. Adiados vencidos.
  const vencidos = itens
    .filter((i) => adiadoVencido(i, agora))
    .sort((a, b) => ((a.adiadoAte as string) < (b.adiadoAte as string) ? -1 : 1));
  for (const item of vencidos) {
    const subtarefa = subPorId.get(item.subtarefaId);
    const bloco = subtarefa ? blocoPorId.get(subtarefa.blocoId) : undefined;
    if (!subtarefa || !bloco || vistos.has(subtarefa.id)) continue;
    vistos.add(subtarefa.id);
    fila.push({ subtarefa, bloco, item, voltouDoAdiamento: true });
  }

  const pendentesDoBloco = (bloco: Bloco): CardDaFila[] => {
    const cards: CardDaFila[] = [];
    for (const item of itens) {
      if (item.status !== 'pendente') continue;
      const subtarefa = subPorId.get(item.subtarefaId);
      if (!subtarefa || subtarefa.blocoId !== bloco.id) continue;
      cards.push({ subtarefa, bloco, item, voltouDoAdiamento: false });
    }
    return cards.sort(
      (a, b) =>
        GRUPO_ORIGEM[a.item.origem] - GRUPO_ORIGEM[b.item.origem] ||
        a.subtarefa.ordem - b.subtarefa.ordem,
    );
  };

  const ativosOrdenados = [...blocos]
    .filter((b) => blocoAtivoEm(b, dow) && !pulados.has(b.id))
    .sort((a, b) => a.ordem - b.ordem);

  // 2. Blocos de tarefa, 3. blocos de aprendizado.
  for (const tipo of ['tarefa', 'aprendizado'] as const) {
    for (const bloco of ativosOrdenados) {
      if (bloco.tipo !== tipo) continue;
      for (const card of pendentesDoBloco(bloco)) {
        if (vistos.has(card.subtarefa.id)) continue;
        vistos.add(card.subtarefa.id);
        fila.push(card);
      }
    }
  }

  return fila;
}

/** Instantes dos adiados que ainda vão voltar (crescente). Os de blocos pulados hoje não voltam. */
export function proximosAdiados(estado: EstadoDoDia, agora: Date, pulados: ReadonlySet<Id> = new Set()): InstanteISO[] {
  return Object.values(estado.itens)
    .filter(
      (i) =>
        i.status === 'adiado' && i.adiadoAte !== null && !adiadoVencido(i, agora) && !pulados.has(i.subtarefaId),
    )
    .map((i) => i.adiadoAte as string)
    .sort();
}

/** Itens jogados pra cima (lista Hoje) ainda não feitos. */
export function itensEmHoje(estado: EstadoDoDia): ItemDoDia[] {
  return Object.values(estado.itens).filter((i) => i.status === 'hoje');
}
