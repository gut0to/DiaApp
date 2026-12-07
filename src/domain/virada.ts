import { escolherPalavras } from './aprendizado';
import { blocoAtivoEm, diaDaSemana, diaLogico } from './dia';
import { ehPalavra, type Bloco, type Config, type DiaISO, type EstadoDoDia, type Id, type ItemDoDia, type Origem, type Subtarefa } from './types';

function pendente(subtarefaId: Id, origem: Origem): ItemDoDia {
  return { subtarefaId, status: 'pendente', origem, adiadoAte: null };
}

export function pontualVisivel(s: Subtarefa, hoje: DiaISO): boolean {
  return !s.rotina && s.concluidaEm === null && (s.dataMarcada === null || s.dataMarcada <= hoje);
}

/** Origem "natural" de uma subtarefa de bloco de tarefa ativo hoje, ou null se não entra. */
function origemNatural(s: Subtarefa, hoje: DiaISO): Origem | null {
  if (s.concluidaEm !== null) return null;
  if (s.rotina) return 'rotina';
  if (pontualVisivel(s, hoje)) return 'pontual';
  return null;
}

/**
 * Vira o dia: monta o EstadoDoDia de hoje a partir do estado anterior.
 * Se o app ficou dias fechado é uma virada só; dias perdidos não geram registros.
 */
export function virarDia(
  estadoAnterior: EstadoDoDia | null,
  blocos: Bloco[],
  subtarefas: Subtarefa[],
  config: Config,
  agora: Date,
): EstadoDoDia {
  const hoje = diaLogico(agora);
  const dow = diaDaSemana(hoje);
  const blocoPorId = new Map(blocos.map((b) => [b.id, b]));
  const subPorId = new Map(subtarefas.map((s) => [s.id, s]));

  // 1. Sobras a partir do estado anterior.
  const sobras = new Map<Id, Origem>();
  if (estadoAnterior) {
    const dowAnterior = diaDaSemana(estadoAnterior.dia);
    for (const item of Object.values(estadoAnterior.itens)) {
      const sub = subPorId.get(item.subtarefaId);
      if (!sub || sub.concluidaEm !== null) continue;
      const bloco = blocoPorId.get(sub.blocoId);
      if (!bloco || bloco.tipo !== 'tarefa') continue;
      if (item.status === 'hoje' || item.status === 'adiado') {
        sobras.set(sub.id, 'sobra');
      } else if (item.status === 'naoHoje') {
        sobras.set(sub.id, 'naoHojeOntem');
      } else if (
        item.status === 'pendente' &&
        (item.origem === 'sobra' || item.origem === 'naoHojeOntem') &&
        !blocoAtivoEm(bloco, dowAnterior)
      ) {
        // Sobra guardada de um bloco que estava inativo: continua esperando.
        sobras.set(sub.id, item.origem);
      }
    }
  }

  const itens: Record<Id, ItemDoDia> = {};

  // 2. Blocos de tarefa.
  for (const bloco of blocos) {
    if (bloco.tipo !== 'tarefa') continue;
    const ativo = blocoAtivoEm(bloco, dow);
    for (const sub of subtarefas) {
      if (sub.blocoId !== bloco.id || sub.concluidaEm !== null) continue;
      if (ativo) {
        if (sub.rotina) {
          itens[sub.id] = pendente(sub.id, 'rotina'); // rotina ganha (R11)
        } else if (sobras.has(sub.id)) {
          itens[sub.id] = pendente(sub.id, sobras.get(sub.id) as Origem);
        } else if (pontualVisivel(sub, hoje)) {
          itens[sub.id] = pendente(sub.id, 'pontual');
        }
      } else if (!sub.rotina && sobras.has(sub.id)) {
        // Bloco inativo hoje: a sobra fica guardada (filtrada da fila).
        itens[sub.id] = pendente(sub.id, sobras.get(sub.id) as Origem);
      }
    }
  }

  // 3. Palavras do dia: todas as revisões vencidas + até N novas.
  const blocosAprendizado = blocos.filter((b) => b.tipo === 'aprendizado' && blocoAtivoEm(b, dow));
  const palavras = escolherPalavras(blocosAprendizado, subtarefas, hoje, config.palavrasPorDia);
  for (const id of palavras.revisoes) itens[id] = pendente(id, 'revisao');
  for (const id of palavras.novas) itens[id] = pendente(id, 'aprendizado');

  return { dia: hoje, itens };
}

/**
 * Ajusta o estado do dia corrente depois de uma edição estrutural no meio do dia
 * (criar/editar/apagar subtarefa, mudar bloco, importar palavras, mudar config).
 * Não mexe em itens já decididos; só inclui o que falta e tira o que não cabe mais.
 */
export function reconciliarDia(
  estado: EstadoDoDia,
  blocos: Bloco[],
  subtarefas: Subtarefa[],
  config: Config,
): EstadoDoDia {
  const hoje = estado.dia;
  const dow = diaDaSemana(hoje);
  const blocoPorId = new Map(blocos.map((b) => [b.id, b]));
  const subPorId = new Map(subtarefas.map((s) => [s.id, s]));
  const itens: Record<Id, ItemDoDia> = {};

  // Mantém/ajusta os itens existentes.
  for (const item of Object.values(estado.itens)) {
    const sub = subPorId.get(item.subtarefaId);
    const bloco = sub ? blocoPorId.get(sub.blocoId) : undefined;
    if (!sub || !bloco) continue; // apagada: sai do dia (histórico fica)
    if (bloco.tipo === 'frase') continue; // frases nunca viram card

    if (bloco.tipo === 'aprendizado') {
      if (ehPalavra(item.origem)) itens[sub.id] = item;
      // Já decidida hoje como tarefa: vira palavra "revisão" para não gastar a cota de novas.
      else if (item.status !== 'pendente') itens[sub.id] = { ...item, origem: 'revisao' };
      continue;
    }

    if (ehPalavra(item.origem)) {
      // Bloco virou de tarefa: reentra pela regra normal abaixo.
      if (item.status !== 'pendente') itens[sub.id] = { ...item, origem: 'pontual' };
      continue;
    }

    if (item.status !== 'pendente') {
      itens[sub.id] = item;
      continue;
    }

    // Pendente: acompanha mudanças de rotina/data.
    if (sub.concluidaEm !== null) continue;
    if (sub.rotina) {
      itens[sub.id] = { ...item, origem: 'rotina' };
    } else if (item.origem === 'rotina') {
      if (pontualVisivel(sub, hoje)) itens[sub.id] = { ...item, origem: 'pontual' };
    } else if (item.origem === 'pontual') {
      if (pontualVisivel(sub, hoje)) itens[sub.id] = item;
    } else {
      itens[sub.id] = item; // sobra / naoHojeOntem
    }
  }

  // Inclui o que falta nos blocos de tarefa ativos hoje.
  for (const sub of subtarefas) {
    if (itens[sub.id]) continue;
    const bloco = blocoPorId.get(sub.blocoId);
    if (!bloco || bloco.tipo !== 'tarefa' || !blocoAtivoEm(bloco, dow)) continue;
    const origem = origemNatural(sub, hoje);
    if (origem) itens[sub.id] = pendente(sub.id, origem);
  }

  // Completa as palavras do dia: revisões vencidas que faltam + novas até o limite.
  const novasNoDia = Object.values(itens).filter((i) => i.origem === 'aprendizado').length;
  const blocosAprendizado = blocos.filter((b) => b.tipo === 'aprendizado' && blocoAtivoEm(b, dow));
  const ja = new Set(Object.keys(itens));
  const palavras = escolherPalavras(blocosAprendizado, subtarefas, hoje, config.palavrasPorDia - novasNoDia, ja);
  for (const id of palavras.revisoes) itens[id] = pendente(id, 'revisao');
  for (const id of palavras.novas) itens[id] = pendente(id, 'aprendizado');

  return { dia: hoje, itens };
}
