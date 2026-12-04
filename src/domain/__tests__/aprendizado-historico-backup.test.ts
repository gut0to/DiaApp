import { escolherPalavras } from '../aprendizado';
import { BACKUP_APP, validarBackup } from '../backup';
import { agruparPorDia, contarDia } from '../historico';
import { mover } from '../ordem';
import type { EventoHistorico } from '../types';
import { bloco, config, sub } from './fabricas';

describe('palavras do dia', () => {
  const w1 = bloco({ id: 'w1', tipo: 'aprendizado', ordem: 1 });
  const w2 = bloco({ id: 'w2', tipo: 'aprendizado', ordem: 2 });

  it('nunca vistas primeiro, depois vistas há mais tempo; aprendidas por último', () => {
    const subs = [
      sub('w1', { id: 'aprendida', aprendida: true, ordem: 1 }),
      sub('w1', { id: 'recente', vistaEm: '2026-12-01T10:00:00.000Z', ordem: 2 }),
      sub('w1', { id: 'antiga', vistaEm: '2026-11-01T10:00:00.000Z', ordem: 3 }),
      sub('w2', { id: 'nunca', ordem: 1 }),
    ];
    expect(escolherPalavras([w1, w2], subs, 4)).toEqual(['nunca', 'antiga', 'recente', 'aprendida']);
  });

  it('limite é do app inteiro, não por bloco; empate pela ordem do bloco', () => {
    const subs = [sub('w2', { id: 'b2' }), sub('w1', { id: 'a1' }), sub('w1', { id: 'a2', ordem: 2 })];
    expect(escolherPalavras([w1, w2], subs, 2)).toEqual(['a1', 'a2']);
  });

  it('menos palavras que o limite: mostra as que tiver', () => {
    expect(escolherPalavras([w1], [sub('w1', { id: 'so' })], config().palavrasPorDia)).toEqual(['so']);
  });
});

describe('histórico', () => {
  const ev = (id: string, dia: string, acao: EventoHistorico['acao'], em: string): EventoHistorico => ({
    id,
    dia,
    em,
    acao,
    subtarefaId: 's',
    textoSnapshot: 't',
    blocoNomeSnapshot: 'b',
  });

  it('contagem simples do dia', () => {
    const c = contarDia([
      ev('1', 'd', 'feito', 'a'),
      ev('2', 'd', 'feito', 'b'),
      ev('3', 'd', 'adiado', 'c'),
      ev('4', 'd', 'naoHoje', 'd'),
      ev('5', 'd', 'visto', 'e'),
      ev('6', 'd', 'aprendida', 'f'),
      ev('7', 'd', 'hoje', 'g'),
    ]);
    expect(c).toEqual({ feitos: 2, adiados: 1, naoHoje: 1, palavras: 2 });
  });

  it('agrupa por dia, mais recente primeiro', () => {
    const dias = agruparPorDia([ev('1', '2026-12-01', 'feito', 'x'), ev('2', '2026-12-02', 'feito', 'y')]);
    expect(dias.map((d) => d.dia)).toEqual(['2026-12-02', '2026-12-01']);
  });
});

describe('ordem por arrastar', () => {
  it('mover renumera só o que mudou', () => {
    const itens = [
      { id: 'a', ordem: 1 },
      { id: 'b', ordem: 2 },
      { id: 'c', ordem: 3 },
    ];
    expect(mover(itens, 'c', 0)).toEqual([
      { id: 'c', ordem: 1 },
      { id: 'a', ordem: 2 },
      { id: 'b', ordem: 3 },
    ]);
  });
});

describe('backup', () => {
  const valido = {
    app: BACKUP_APP,
    versao: 1,
    exportadoEm: '2026-12-03T20:00:00.000Z',
    config: config(),
    blocos: [bloco({ id: 'b' })],
    subtarefas: [sub('b')],
    estadoDoDia: { dia: '2026-12-03', itens: {} },
    historico: [],
  };

  it('aceita um backup válido', () => {
    expect(validarBackup(valido).ok).toBe(true);
  });

  it('importar backup de versão maior: recusa', () => {
    const r = validarBackup({ ...valido, versao: 2 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(/versão mais nova/);
  });

  it('backup sem ícone/cor (versão anterior) recebe a aparência padrão', () => {
    const { icone: _i, cor: _c, ...semAparencia } = bloco({ id: 'b', tipo: 'aprendizado' });
    const r = validarBackup({ ...valido, blocos: [semAparencia] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.backup.blocos[0]).toMatchObject({ icone: 'book.closed', cor: 'azul' });
  });

  it('recusa arquivo de outro app ou com dados quebrados', () => {
    expect(validarBackup({ ...valido, app: 'outro' }).ok).toBe(false);
    expect(validarBackup({ ...valido, subtarefas: [sub('inexistente')] }).ok).toBe(false);
    expect(validarBackup('lixo').ok).toBe(false);
  });
});
