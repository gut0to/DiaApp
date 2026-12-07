import { listaDinamico } from '../dinamico';
import { dataAoSalvar, marcarDataPorPadrao, novaSubtarefa } from '../subtarefa';
import type { EstadoDoDia, EventoHistorico } from '../types';
import { bloco, sub } from './fabricas';

describe('lista Dinâmico', () => {
  const b1 = bloco({ id: 'b1', ordem: 2 });
  const b2 = bloco({ id: 'b2', ordem: 1 });
  const subs = [sub('b1', { id: 'x', ordem: 2 }), sub('b1', { id: 'y', ordem: 1 }), sub('b2', { id: 'z' }), sub('b2', { id: 'w' })];
  const item = (id: string, status: 'hoje' | 'feito' | 'pendente') => ({ subtarefaId: id, status, origem: 'pontual' as const, adiadoAte: null });
  const estado: EstadoDoDia = {
    dia: '2026-12-07',
    itens: { x: item('x', 'hoje'), y: item('y', 'feito'), z: item('z', 'hoje'), w: item('w', 'feito') },
  };
  const ev = (id: string): EventoHistorico => ({
    id: `e-${id}`, dia: '2026-12-07', em: '2026-12-07T10:00:00.000Z', acao: 'hoje', subtarefaId: id, textoSnapshot: id, blocoNomeSnapshot: 'b',
  });

  it('agrupa na ordem da Home; feito só aparece se veio por ⬆️ hoje; pendentes antes', () => {
    const r = listaDinamico(estado, [b1, b2], subs, [ev('x'), ev('y'), ev('z')]);
    expect(r.pendentes).toBe(2);
    expect(r.grupos.map((g) => g.bloco.id)).toEqual(['b2', 'b1']);
    expect(r.grupos[1].itens.map((i) => [i.sub.id, i.feito])).toEqual([['x', false], ['y', true]]);
    expect(r.grupos[0].itens.map((i) => i.sub.id)).toEqual(['z']); // w foi feito por ➡️, não está na lista
  });
});

describe('subtarefa', () => {
  it('fábrica: tudo zerado além do que foi passado', () => {
    const s = novaSubtarefa({ id: 'n', blocoId: 'b', texto: 't', ordem: 3, criadoEm: 'c', rotina: true });
    expect(s).toMatchObject({ rotina: true, dataMarcada: null, concluidaEm: null, intervaloDias: 0, proximaRevisao: null });
  });

  it('data só fica em tarefa pontual com a chave ligada', () => {
    const tarefa = bloco({ tipo: 'tarefa' });
    const comData = { rotina: false, dataMarcada: '2026-12-10' };
    expect(dataAoSalvar(tarefa, comData, true)).toBe('2026-12-10');
    expect(dataAoSalvar(tarefa, comData, false)).toBeNull();
    expect(dataAoSalvar(tarefa, { ...comData, rotina: true }, true)).toBeNull();
    expect(dataAoSalvar(bloco({ tipo: 'frase' }), comData, true)).toBeNull();
  });

  it('a chave de data começa ligada na Agenda ou quando já há data', () => {
    expect(marcarDataPorPadrao(bloco({ dataPadrao: true }), { dataMarcada: null })).toBe(true);
    expect(marcarDataPorPadrao(bloco(), { dataMarcada: '2026-12-10' })).toBe(true);
    expect(marcarDataPorPadrao(bloco(), { dataMarcada: null })).toBe(false);
  });
});
