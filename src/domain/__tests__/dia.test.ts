import { blocoAtivoEm, diaDaSemana, diaLogico, proximaVirada, somarDias } from '../dia';
import { em } from './fabricas';

describe('dia lógico (vira às 03:00)', () => {
  // 2026-12-02 é quarta-feira.
  it('02:59 de quarta ainda é terça', () => {
    expect(diaLogico(em(2026, 12, 2, 2, 59))).toBe('2026-12-01');
  });

  it('03:00 de quarta já é quarta', () => {
    expect(diaLogico(em(2026, 12, 2, 3, 0))).toBe('2026-12-02');
  });

  it('01:30 da virada de mês/ano continua no dia anterior', () => {
    expect(diaLogico(em(2027, 1, 1, 1, 30))).toBe('2026-12-31');
  });

  it('próxima virada: antes das 3h é hoje às 3h; depois, amanhã às 3h', () => {
    expect(proximaVirada(em(2026, 12, 2, 1, 0)).getTime()).toBe(em(2026, 12, 2, 3, 0).getTime());
    expect(proximaVirada(em(2026, 12, 2, 3, 0)).getTime()).toBe(em(2026, 12, 3, 3, 0).getTime());
    expect(proximaVirada(em(2026, 12, 2, 22, 0)).getTime()).toBe(em(2026, 12, 3, 3, 0).getTime());
  });

  it('dia da semana do dia lógico', () => {
    expect(diaDaSemana('2026-12-02')).toBe(3);
    expect(diaDaSemana('2026-12-06')).toBe(0);
  });

  it('somar dias atravessa o mês', () => {
    expect(somarDias('2026-11-30', 1)).toBe('2026-12-01');
  });

  it('bloco sem dias marcados é ativo todo dia; com dias, só neles', () => {
    expect(blocoAtivoEm({ diasSemana: [] }, 6)).toBe(true);
    expect(blocoAtivoEm({ diasSemana: [1, 2, 3, 4, 5] }, 6)).toBe(false);
    expect(blocoAtivoEm({ diasSemana: [1, 2, 3, 4, 5] }, 1)).toBe(true);
  });
});
