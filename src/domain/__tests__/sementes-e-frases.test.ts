import { fraseDoDia } from '../frases';
import { SEMENTES, sementesQueFaltam } from '../sementes';
import { bloco, sub } from './fabricas';

describe('blocos iniciais', () => {
  it('app novo: cria todos', () => {
    expect(sementesQueFaltam([]).map((s) => s.nome)).toEqual(SEMENTES.map((s) => s.nome));
  });

  it('app com dados: só os que faltam, sem diferenciar maiúsculas', () => {
    const faltam = sementesQueFaltam([{ nome: 'rotina' }, { nome: ' Casa ' }, { nome: 'Guto' }]).map((s) => s.nome);
    expect(faltam).not.toContain('Rotina');
    expect(faltam).not.toContain('Casa');
    expect(faltam).toContain('BIGDEAL');
  });

  it('Rotina já cria rotina, Agenda já liga a data, Frases vem preenchido', () => {
    const porNome = new Map(SEMENTES.map((s) => [s.nome, s]));
    expect(porNome.get('Rotina')?.rotinaPadrao).toBe(true);
    expect(porNome.get('Agenda')?.dataPadrao).toBe(true);
    expect(porNome.get('Frases')?.tipo).toBe('frase');
    expect(porNome.get('Frases')?.itens?.length).toBeGreaterThanOrEqual(30);
  });
});

describe('frase do dia', () => {
  const f = bloco({ id: 'f', tipo: 'frase' });
  const t = bloco({ id: 't' });
  const frases = [sub('f', { id: 'a', ordem: 1, texto: 'A' }), sub('f', { id: 'b', ordem: 2, texto: 'B' })];

  it('gira uma por dia e repete o ciclo', () => {
    const d1 = fraseDoDia([f], frases, '2026-12-07')?.id;
    const d2 = fraseDoDia([f], frases, '2026-12-08')?.id;
    const d3 = fraseDoDia([f], frases, '2026-12-09')?.id;
    expect(d1).not.toBe(d2);
    expect(d3).toBe(d1);
  });

  it('ignora blocos que não são de frase; sem frases devolve null', () => {
    expect(fraseDoDia([t], [sub('t', { texto: 'tarefa' })], '2026-12-07')).toBeNull();
    expect(fraseDoDia([f], [], '2026-12-07')).toBeNull();
  });
});
