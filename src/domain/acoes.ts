import { responderPalavra, type Dificuldade } from './aprendizado';
import { proximaVirada } from './dia';
import {
  ADIAR_MINUTOS,
  type AcaoHistorico,
  type Bloco,
  type Efeito,
  type EstadoDoDia,
  type EventoHistorico,
  type Gesto,
  type Id,
  type ItemDoDia,
  type StatusDoDia,
  type Subtarefa,
} from './types';

export interface ResultadoAcao {
  estado: EstadoDoDia;
  subtarefa: Subtarefa;
  evento: EventoHistorico | null;
  efeitos: Efeito[];
  /** Item antes e depois, para desfazer/refazer. */
  itemAntes: ItemDoDia;
  itemDepois: ItemDoDia;
  subtarefaAntes: Subtarefa;
}

export interface EntradaGesto {
  estado: EstadoDoDia;
  subtarefa: Subtarefa;
  bloco: Bloco;
  gesto: Gesto;
  agora: Date;
  /** Id do evento de histórico (gerado fora do domínio). */
  eventoId: Id;
  /** Duração do adiamento. Fixo em 120; só o atalho de dev muda. */
  adiarMinutos?: number;
}

/** Rótulo curto da ação de cada gesto, por tipo de bloco (usado na UI e nos botões). */
export function rotuloDoGesto(gesto: Gesto, tipo: Bloco['tipo']): string {
  if (tipo === 'aprendizado') {
    return { cima: 'Médio', esquerda: 'Difícil', direita: 'Fácil', baixo: 'Pular hoje' }[gesto];
  }
  return { cima: 'Dinâmico', esquerda: 'Adiar 2 h', direita: 'Feito', baixo: 'Não hoje' }[gesto];
}

export function itemAtual(estado: EstadoDoDia, subtarefa: Subtarefa, bloco: Bloco): ItemDoDia {
  return (
    estado.itens[subtarefa.id] ?? {
      subtarefaId: subtarefa.id,
      status: 'pendente',
      origem:
        bloco.tipo === 'aprendizado'
          ? subtarefa.proximaRevisao === null
            ? 'aprendizado'
            : 'revisao'
          : subtarefa.rotina
            ? 'rotina'
            : 'pontual',
      adiadoAte: null,
    }
  );
}

/** Palavra: cada gesto (menos ⬇️) é uma resposta da repetição espaçada (D35). */
const DIFICULDADE_DO_GESTO: Record<Exclude<Gesto, 'baixo'>, Dificuldade> = {
  direita: 'facil',
  cima: 'medio',
  esquerda: 'dificil',
};

function efeitoCancelarSeAdiado(item: ItemDoDia, subtarefa: Subtarefa): Efeito[] {
  if (item.status !== 'adiado') return [];
  return [{ tipo: 'cancelarAdiado', subtarefaId: subtarefa.id, texto: subtarefa.texto, em: item.adiadoAte }];
}

/** Aplica um gesto do card: devolve o novo estado, a subtarefa atualizada, o evento e os efeitos. */
export function aplicarGesto({
  estado,
  subtarefa,
  bloco,
  gesto,
  agora,
  eventoId,
  adiarMinutos = ADIAR_MINUTOS,
}: EntradaGesto): ResultadoAcao {
  const antes = itemAtual(estado, subtarefa, bloco);
  const agoraISO = agora.toISOString();
  let status: StatusDoDia;
  let adiadoAte: string | null = null;
  let acao: AcaoHistorico;
  let novaSub: Subtarefa = subtarefa;
  const efeitos: Efeito[] = [];
  const aprendizado = bloco.tipo === 'aprendizado';

  if (aprendizado && gesto !== 'baixo') {
    const d = DIFICULDADE_DO_GESTO[gesto];
    status = 'feito';
    acao = d;
    efeitos.push(...efeitoCancelarSeAdiado(antes, subtarefa));
    novaSub = responderPalavra(subtarefa, d, estado.dia, agoraISO);
  } else if (gesto === 'esquerda') {
    status = 'adiado';
    const volta = new Date(agora.getTime() + adiarMinutos * 60_000);
    adiadoAte = volta.toISOString();
    acao = 'adiado';
    efeitos.push(...efeitoCancelarSeAdiado(antes, subtarefa));
    if (volta.getTime() < proximaVirada(agora).getTime()) {
      efeitos.push({ tipo: 'agendarAdiado', subtarefaId: subtarefa.id, texto: subtarefa.texto, em: adiadoAte });
    }
  } else if (gesto === 'baixo') {
    status = 'naoHoje';
    acao = 'naoHoje';
    efeitos.push(...efeitoCancelarSeAdiado(antes, subtarefa));
  } else if (gesto === 'cima') {
    status = 'hoje';
    acao = 'hoje';
    efeitos.push(...efeitoCancelarSeAdiado(antes, subtarefa));
  } else {
    status = 'feito';
    acao = 'feito';
    efeitos.push(...efeitoCancelarSeAdiado(antes, subtarefa));
    if (!subtarefa.rotina) novaSub = { ...subtarefa, concluidaEm: agoraISO };
  }

  if (antes.status === 'hoje' || status === 'hoje') efeitos.push({ tipo: 'reavaliarFimDaTarde' });

  const depois: ItemDoDia = { ...antes, status, adiadoAte };
  const evento: EventoHistorico = {
    id: eventoId,
    dia: estado.dia,
    em: agoraISO,
    acao,
    subtarefaId: subtarefa.id,
    textoSnapshot: subtarefa.texto,
    blocoNomeSnapshot: bloco.nome,
  };

  return {
    estado: { ...estado, itens: { ...estado.itens, [subtarefa.id]: depois } },
    subtarefa: novaSub,
    evento,
    efeitos,
    itemAntes: antes,
    itemDepois: depois,
    subtarefaAntes: subtarefa,
  };
}

/** Lista Hoje: marcar como feito = mesmo efeito do gesto "direita". */
export function marcarFeitoNaListaHoje(entrada: Omit<EntradaGesto, 'gesto'>): ResultadoAcao {
  return aplicarGesto({ ...entrada, gesto: 'direita' });
}

/**
 * Lista Hoje: desmarcar no mesmo dia desfaz o "feito": volta para Hoje e reabre a pontual.
 * O evento "feito" do dia deve ser apagado do histórico pela camada de dados.
 */
export function desmarcarFeitoNaListaHoje(
  estado: EstadoDoDia,
  subtarefa: Subtarefa,
): { estado: EstadoDoDia; subtarefa: Subtarefa; efeitos: Efeito[] } {
  const item = estado.itens[subtarefa.id];
  if (!item || item.status !== 'feito') return { estado, subtarefa, efeitos: [] };
  return {
    estado: { ...estado, itens: { ...estado.itens, [subtarefa.id]: { ...item, status: 'hoje', adiadoAte: null } } },
    subtarefa: subtarefa.rotina ? subtarefa : { ...subtarefa, concluidaEm: null },
    efeitos: [{ tipo: 'reavaliarFimDaTarde' }],
  };
}
