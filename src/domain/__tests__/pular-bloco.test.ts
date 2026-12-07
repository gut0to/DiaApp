import { alternarPulo, montarFila, proximosAdiados, puladosDoDia, subtarefasPuladas } from '../fila';
import { virarDia } from '../virada';
import { bloco, config, em, sub } from './fabricas';

const QUA = em(2026, 12, 2, 8);
const QUI = em(2026, 12, 3, 8);

const ids = (fila: ReturnType<typeof montarFila>) => fila.map((c) => c.subtarefa.id);

describe('pular bloco hoje', () => {
  const blocos = [bloco({ id: 'a', ordem: 1 }), bloco({ id: 'b', ordem: 2 })];
  const subs = [sub('a', { id: 'a1' }), sub('a', { id: 'a2', ordem: 2, rotina: true }), sub('b', { id: 'b1' })];

  it('o bloco pulado sai da fila de hoje; os outros seguem', () => {
    const e = virarDia(null, blocos, subs, config(), QUA);
    const pulados = alternarPulo(null, e.dia, 'a', true);
    expect(ids(montarFila(e, blocos, subs, QUA, puladosDoDia(pulados, e.dia)))).toEqual(['b1']);
  });

  it('voltar pra hoje devolve os cards', () => {
    const e = virarDia(null, blocos, subs, config(), QUA);
    const pulados = alternarPulo(alternarPulo(null, e.dia, 'a', true), e.dia, 'a', false);
    expect(ids(montarFila(e, blocos, subs, QUA, puladosDoDia(pulados, e.dia)))).toEqual(['a2', 'a1', 'b1']);
  });

  it('no dia seguinte o pulo não vale mais e o bloco volta na posição normal', () => {
    const ontem = virarDia(null, blocos, subs, config(), QUA);
    const pulados = alternarPulo(null, ontem.dia, 'a', true);
    const hoje = virarDia(ontem, blocos, subs, config(), QUI);
    expect(puladosDoDia(pulados, hoje.dia).size).toBe(0);
    expect(hoje.itens.a1).toMatchObject({ status: 'pendente' });
    expect(hoje.itens.a2).toMatchObject({ status: 'pendente', origem: 'rotina' });
    expect(ids(montarFila(hoje, blocos, subs, QUI, puladosDoDia(pulados, hoje.dia)))).toEqual(['a2', 'a1', 'b1']);
  });

  it('pular num dia novo descarta os pulos de ontem', () => {
    const p = alternarPulo({ dia: '2026-12-02', ids: ['a'] }, '2026-12-03', 'b', true);
    expect(p).toEqual({ dia: '2026-12-03', ids: ['b'] });
  });
});

describe('adiados de bloco pulado', () => {
  it('não contam como "voltam às" e as subtarefas puladas são as do bloco', () => {
    const blocos = [bloco({ id: 'a' }), bloco({ id: 'b', ordem: 2 })];
    const subs = [sub('a', { id: 'a1' }), sub('b', { id: 'b1' })];
    const e = virarDia(null, blocos, subs, config(), QUA);
    const adiado = (id: string) => ({ subtarefaId: id, status: 'adiado' as const, origem: 'pontual' as const, adiadoAte: '2026-12-02T15:00:00.000Z' });
    const estado = { ...e, itens: { a1: adiado('a1'), b1: adiado('b1') } };
    const pulados = subtarefasPuladas(subs, new Set(['a']));
    expect([...pulados]).toEqual(['a1']);
    expect(proximosAdiados(estado, QUA, pulados)).toHaveLength(1);
    expect(proximosAdiados(estado, QUA)).toHaveLength(2);
  });
});
