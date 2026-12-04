import { aplicarGesto } from '../acoes';
import { montarFila, proximosAdiados } from '../fila';
import type { EstadoDoDia } from '../types';
import { reconciliarDia, virarDia } from '../virada';
import { bloco, config, em, sub } from './fabricas';

const QUA = em(2026, 12, 2, 8); // quarta 08:00
const QUI = em(2026, 12, 3, 8);
const SAB = em(2026, 12, 5, 8);
const SEG = em(2026, 12, 7, 8);

const ids = (fila: ReturnType<typeof montarFila>) => fila.map((c) => c.subtarefa.id);

describe('virada do dia', () => {
  it('primeira abertura: rotina e pontuais pendentes entram; concluídas não', () => {
    const b = bloco({ id: 'b' });
    const subs = [
      sub('b', { id: 'r', rotina: true }),
      sub('b', { id: 'p', ordem: 2 }),
      sub('b', { id: 'c', ordem: 3, concluidaEm: '2026-12-01T10:00:00.000Z' }),
    ];
    const e = virarDia(null, [b], subs, config(), QUA);
    expect(e.dia).toBe('2026-12-02');
    expect(Object.keys(e.itens).sort()).toEqual(['p', 'r']);
    expect(e.itens.r.origem).toBe('rotina');
    expect(e.itens.p.origem).toBe('pontual');
  });

  it('app fechado por 3 dias: uma virada só, sobras corretas', () => {
    const b = bloco({ id: 'b' });
    const subs = [
      sub('b', { id: 'h' }),
      sub('b', { id: 'a', ordem: 2 }),
      sub('b', { id: 'n', ordem: 3 }),
      sub('b', { id: 'f', ordem: 4, rotina: true }),
    ];
    const anterior: EstadoDoDia = {
      dia: '2026-11-29',
      itens: {
        h: { subtarefaId: 'h', status: 'hoje', origem: 'pontual', adiadoAte: null },
        a: { subtarefaId: 'a', status: 'adiado', origem: 'pontual', adiadoAte: '2026-11-29T20:00:00.000Z' },
        n: { subtarefaId: 'n', status: 'naoHoje', origem: 'pontual', adiadoAte: null },
        f: { subtarefaId: 'f', status: 'feito', origem: 'rotina', adiadoAte: null },
      },
    };
    const e = virarDia(anterior, [b], subs, config(), QUA);
    expect(e.dia).toBe('2026-12-02');
    expect(e.itens.h).toMatchObject({ status: 'pendente', origem: 'sobra' });
    expect(e.itens.a).toMatchObject({ status: 'pendente', origem: 'sobra', adiadoAte: null });
    expect(e.itens.n).toMatchObject({ status: 'pendente', origem: 'naoHojeOntem' });
    expect(e.itens.f).toMatchObject({ status: 'pendente', origem: 'rotina' });
  });

  it('rotina que estava em Hoje e não foi feita aparece uma vez, como rotina', () => {
    const b = bloco({ id: 'b' });
    const subs = [sub('b', { id: 'r', rotina: true })];
    const anterior: EstadoDoDia = {
      dia: '2026-12-01',
      itens: { r: { subtarefaId: 'r', status: 'hoje', origem: 'rotina', adiadoAte: null } },
    };
    const e = virarDia(anterior, [b], subs, config(), QUA);
    const fila = montarFila(e, [b], subs, QUA);
    expect(ids(fila)).toEqual(['r']);
    expect(fila[0].item.origem).toBe('rotina');
  });

  it('adiado às 01:30 (+2h = 03:30, depois da virada): sem notificação e vira sobra', () => {
    const b = bloco({ id: 'b' });
    const s = sub('b', { id: 'x' });
    const agora = em(2026, 12, 3, 1, 30); // ainda é dia lógico 02/12
    const estado = virarDia(null, [b], [s], config(), em(2026, 12, 2, 9));
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'esquerda', agora, eventoId: 'e1' });
    expect(r.efeitos.some((ef) => ef.tipo === 'agendarAdiado')).toBe(false);
    const depois = virarDia(r.estado, [b], [s], config(), em(2026, 12, 3, 3, 10));
    expect(depois.itens.x).toMatchObject({ status: 'pendente', origem: 'sobra' });
  });

  it('bloco inativo hoje: nenhuma subtarefa na fila; sobras preservadas até o próximo dia ativo', () => {
    const guto = bloco({ id: 'g', nome: 'Guto', diasSemana: [1, 2, 3, 4, 5] });
    const subs = [sub('g', { id: 'r', rotina: true }), sub('g', { id: 'p', ordem: 2 })];
    // Sexta: p foi pra Hoje e não saiu.
    const sexta: EstadoDoDia = {
      dia: '2026-12-04',
      itens: {
        r: { subtarefaId: 'r', status: 'feito', origem: 'rotina', adiadoAte: null },
        p: { subtarefaId: 'p', status: 'hoje', origem: 'pontual', adiadoAte: null },
      },
    };
    const sabado = virarDia(sexta, [guto], subs, config(), SAB);
    expect(montarFila(sabado, [guto], subs, SAB)).toEqual([]);
    expect(sabado.itens.p).toMatchObject({ status: 'pendente', origem: 'sobra' });

    const domingo = virarDia(sabado, [guto], subs, config(), em(2026, 12, 6, 8));
    expect(domingo.itens.p).toMatchObject({ origem: 'sobra' });

    const segunda = virarDia(domingo, [guto], subs, config(), SEG);
    expect(ids(montarFila(segunda, [guto], subs, SEG))).toEqual(['r', 'p']);
    expect(segunda.itens.p.origem).toBe('sobra');
  });

  it('pontual com data futura não aparece; no dia marcado, aparece', () => {
    const b = bloco({ id: 'b' });
    const s = sub('b', { id: 'x', dataMarcada: '2026-12-03' });
    const qua = virarDia(null, [b], [s], config(), QUA);
    expect(montarFila(qua, [b], [s], QUA)).toEqual([]);
    const qui = virarDia(qua, [b], [s], config(), QUI);
    expect(ids(montarFila(qui, [b], [s], QUI))).toEqual(['x']);
  });
});

describe('montagem da fila', () => {
  it('dentro do bloco: rotina > sobra > pontual > não hoje de ontem', () => {
    const b = bloco({ id: 'b' });
    const subs = [
      sub('b', { id: 'naoHoje', ordem: 1 }),
      sub('b', { id: 'pontual', ordem: 2 }),
      sub('b', { id: 'sobra', ordem: 3 }),
      sub('b', { id: 'rotina', ordem: 4, rotina: true }),
    ];
    const anterior: EstadoDoDia = {
      dia: '2026-12-01',
      itens: {
        naoHoje: { subtarefaId: 'naoHoje', status: 'naoHoje', origem: 'pontual', adiadoAte: null },
        sobra: { subtarefaId: 'sobra', status: 'hoje', origem: 'pontual', adiadoAte: null },
        pontual: { subtarefaId: 'pontual', status: 'pendente', origem: 'pontual', adiadoAte: null },
      },
    };
    const e = virarDia(anterior, [b], subs, config(), QUA);
    expect(ids(montarFila(e, [b], subs, QUA))).toEqual(['rotina', 'sobra', 'pontual', 'naoHoje']);
  });

  it('adiados vencidos vão para o topo, por ordem de vencimento', () => {
    const b1 = bloco({ id: 'b1', ordem: 1 });
    const b2 = bloco({ id: 'b2', ordem: 2 });
    const subs = [sub('b1', { id: 'a' }), sub('b2', { id: 'z' }), sub('b2', { id: 'y', ordem: 2 })];
    const estado: EstadoDoDia = {
      dia: '2026-12-02',
      itens: {
        a: { subtarefaId: 'a', status: 'pendente', origem: 'pontual', adiadoAte: null },
        z: { subtarefaId: 'z', status: 'adiado', origem: 'pontual', adiadoAte: em(2026, 12, 2, 10).toISOString() },
        y: { subtarefaId: 'y', status: 'adiado', origem: 'pontual', adiadoAte: em(2026, 12, 2, 9).toISOString() },
      },
    };
    expect(ids(montarFila(estado, [b1, b2], subs, em(2026, 12, 2, 8)))).toEqual(['a']);
    expect(proximosAdiados(estado, em(2026, 12, 2, 8))).toHaveLength(2);
    expect(ids(montarFila(estado, [b1, b2], subs, em(2026, 12, 2, 11)))).toEqual(['y', 'z', 'a']);
  });

  it('reordenar blocos no meio do dia muda a fila na hora', () => {
    const b1 = bloco({ id: 'b1', ordem: 1 });
    const b2 = bloco({ id: 'b2', ordem: 2 });
    const subs = [sub('b1', { id: 'um' }), sub('b2', { id: 'dois' })];
    const e = virarDia(null, [b1, b2], subs, config(), QUA);
    expect(ids(montarFila(e, [b1, b2], subs, QUA))).toEqual(['um', 'dois']);
    const reordenados = [{ ...b1, ordem: 2 }, { ...b2, ordem: 1 }];
    expect(ids(montarFila(e, reordenados, subs, QUA))).toEqual(['dois', 'um']);
  });

  it('aprendizado sempre no fim, mesmo se o bloco de aprendizado estiver no topo da Home', () => {
    const palavras = bloco({ id: 'w', tipo: 'aprendizado', ordem: 0 });
    const tarefas = bloco({ id: 't', ordem: 1 });
    const subs = [sub('w', { id: 'efemero' }), sub('t', { id: 'tarefa' })];
    const e = virarDia(null, [palavras, tarefas], subs, config(), QUA);
    expect(ids(montarFila(e, [palavras, tarefas], subs, QUA))).toEqual(['tarefa', 'efemero']);
  });

  it('itens decididos (hoje, feito, não hoje, adiado no futuro) não aparecem', () => {
    const b = bloco({ id: 'b' });
    const subs = ['a', 'b', 'c', 'd'].map((id, i) => sub('b', { id, ordem: i }));
    let estado = virarDia(null, [b], subs, config(), QUA);
    const gestos = ['cima', 'direita', 'baixo', 'esquerda'] as const;
    subs.forEach((s, i) => {
      estado = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: gestos[i], agora: QUA, eventoId: `e${i}` }).estado;
    });
    expect(montarFila(estado, [b], subs, QUA)).toEqual([]);
  });
});

describe('edições no meio do dia (reconciliar)', () => {
  it('apagar subtarefa que está em Hoje: some de Hoje', () => {
    const b = bloco({ id: 'b' });
    const s = sub('b', { id: 'x' });
    let estado = virarDia(null, [b], [s], config(), QUA);
    estado = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'cima', agora: QUA, eventoId: 'e' }).estado;
    expect(estado.itens.x.status).toBe('hoje');
    const depois = reconciliarDia(estado, [b], [], config());
    expect(depois.itens.x).toBeUndefined();
  });

  it('subtarefa criada no meio do dia entra na fila; com data futura, não', () => {
    const b = bloco({ id: 'b' });
    const estado = virarDia(null, [b], [], config(), QUA);
    const nova = sub('b', { id: 'nova' });
    const futura = sub('b', { id: 'futura', dataMarcada: '2026-12-10' });
    const r = reconciliarDia(estado, [b], [nova, futura], config());
    expect(r.itens.nova).toMatchObject({ status: 'pendente', origem: 'pontual' });
    expect(r.itens.futura).toBeUndefined();
  });

  it('itens já decididos não são mexidos pela reconciliação', () => {
    const b = bloco({ id: 'b' });
    const s = sub('b', { id: 'x' });
    let estado = virarDia(null, [b], [s], config(), QUA);
    estado = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'baixo', agora: QUA, eventoId: 'e' }).estado;
    expect(reconciliarDia(estado, [b], [s], config()).itens.x.status).toBe('naoHoje');
  });

  it('mover subtarefa para outro bloco (edição pelo card): continua pendente e entra na ordem do bloco novo', () => {
    const b1 = bloco({ id: 'b1', ordem: 1 });
    const b2 = bloco({ id: 'b2', ordem: 2 });
    const subs = [sub('b1', { id: 'x' }), sub('b2', { id: 'y', ordem: 1 })];
    const estado = virarDia(null, [b1, b2], subs, config(), QUA);
    const movida = [{ ...subs[0], blocoId: 'b2', ordem: 2 }, subs[1]];
    const r = reconciliarDia(estado, [b1, b2], movida, config());
    expect(r.itens.x).toMatchObject({ status: 'pendente', origem: 'pontual' });
    expect(montarFila(r, [b1, b2], movida, QUA).map((c) => c.subtarefa.id)).toEqual(['y', 'x']);
  });

  it('importar palavras no meio do dia completa as palavras do dia', () => {
    const w = bloco({ id: 'w', tipo: 'aprendizado' });
    const estado = virarDia(null, [w], [], config(), QUA);
    const palavras = Array.from({ length: 8 }, (_, i) => sub('w', { id: `p${i}`, ordem: i }));
    const r = reconciliarDia(estado, [w], palavras, config());
    expect(Object.values(r.itens).filter((i) => i.origem === 'aprendizado')).toHaveLength(5);
  });
});
