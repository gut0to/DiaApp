import { escolherPalavras, proximoIntervalo, responderPalavra } from '../aprendizado';
import { BACKUP_APP, BACKUP_VERSAO, validarBackup } from '../backup';
import { agruparPorDia, contarDia } from '../historico';
import { mover } from '../ordem';
import type { EventoHistorico } from '../types';
import { bloco, config, sub } from './fabricas';

describe('palavras do dia', () => {
  const w1 = bloco({ id: 'w1', tipo: 'aprendizado', ordem: 1 });
  const w2 = bloco({ id: 'w2', tipo: 'aprendizado', ordem: 2 });

  const HOJE = '2026-12-07';

  it('revisões vencidas entram todas (mais atrasada primeiro); as do futuro não', () => {
    const subs = [
      sub('w1', { id: 'ontem', proximaRevisao: '2026-12-06', intervaloDias: 2, ordem: 1 }),
      sub('w1', { id: 'semana', proximaRevisao: '2026-11-30', intervaloDias: 4, ordem: 2 }),
      sub('w1', { id: 'hoje', proximaRevisao: HOJE, intervaloDias: 1, ordem: 3 }),
      sub('w1', { id: 'futuro', proximaRevisao: '2026-12-10', intervaloDias: 4, ordem: 4 }),
    ];
    expect(escolherPalavras([w1], subs, HOJE, 0).revisoes).toEqual(['semana', 'ontem', 'hoje']);
  });

  it('limite vale só para as novas, no app inteiro; empate pela ordem do bloco', () => {
    const subs = [
      sub('w2', { id: 'b2' }),
      sub('w1', { id: 'a1' }),
      sub('w1', { id: 'a2', ordem: 2 }),
      sub('w2', { id: 'rev', proximaRevisao: HOJE, intervaloDias: 1 }),
    ];
    expect(escolherPalavras([w1, w2], subs, HOJE, 2)).toEqual({ revisoes: ['rev'], novas: ['a1', 'a2'] });
  });

  it('menos palavras que o limite: mostra as que tiver', () => {
    expect(escolherPalavras([w1], [sub('w1', { id: 'so' })], HOJE, config().palavrasPorDia).novas).toEqual(['so']);
  });

  it('intervalo cresce: difícil volta amanhã, médio ×1,5 (mín. 2), fácil ×2,5 (mín. 4)', () => {
    expect(proximoIntervalo(0, 'dificil')).toBe(1);
    expect(proximoIntervalo(10, 'dificil')).toBe(1);
    expect(proximoIntervalo(0, 'medio')).toBe(2);
    expect(proximoIntervalo(4, 'medio')).toBe(6);
    expect(proximoIntervalo(0, 'facil')).toBe(4);
    expect(proximoIntervalo(4, 'facil')).toBe(10);
    expect(proximoIntervalo(10, 'facil')).toBe(25);
  });

  it('responder agenda a próxima revisão a partir do dia lógico', () => {
    const r = responderPalavra(sub('w1', { intervaloDias: 4 }), 'facil', HOJE, '2026-12-07T10:00:00.000Z');
    expect(r).toMatchObject({ intervaloDias: 10, proximaRevisao: '2026-12-17', vistaEm: '2026-12-07T10:00:00.000Z' });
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
    const r = validarBackup({ ...valido, versao: BACKUP_VERSAO + 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(/versão mais nova/);
  });

  it('backup v1 com palavra "aprendida" vira repetição espaçada', () => {
    const palavra = {
      id: 'p', blocoId: 'w', texto: 'efêmero', ordem: 1, rotina: false, dataMarcada: null, concluidaEm: null,
      significado: null, exemplo: null, aprendida: true, vistaEm: '2026-12-01T10:00:00.000Z', criadoEm: 'x',
    };
    const blocoW = { id: 'w', nome: 'Palavras', tipo: 'aprendizado', ordem: 1, diasSemana: [], criadoEm: 'x' };
    const r = validarBackup({ ...valido, blocos: [blocoW], subtarefas: [palavra] });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.backup.subtarefas[0]).toMatchObject({ intervaloDias: 7, proximaRevisao: '2026-12-08' });
      expect(r.backup.blocos[0]).toMatchObject({ rotinaPadrao: false, dataPadrao: false });
      expect(r.backup.config.blocosSemeados).toBe(true);
    }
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
