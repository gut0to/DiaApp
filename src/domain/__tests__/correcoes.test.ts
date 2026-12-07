import { BACKUP_APP, validarBackup } from '../backup';
import { aplicarCamposDoGesto } from '../desfazer';
import { bloco, config, sub } from './fabricas';

describe('desfazer/refazer não apaga edições', () => {
  it('só os campos do gesto voltam; texto e bloco editados ficam', () => {
    const doPasso = sub('b', { id: 'x', texto: 'antigo', concluidaEm: '2026-12-07T10:00:00.000Z' });
    const atual = { ...doPasso, texto: 'novo', blocoId: 'c', concluidaEm: null };
    const r = aplicarCamposDoGesto(atual, doPasso);
    expect(r).toMatchObject({ texto: 'novo', blocoId: 'c', concluidaEm: '2026-12-07T10:00:00.000Z' });
  });
});

describe('backup: palavras e configuração', () => {
  const base = {
    app: BACKUP_APP,
    versao: 1,
    exportadoEm: '2026-12-07T20:00:00.000Z',
    config: config(),
    blocos: [bloco({ id: 'w', tipo: 'aprendizado' })],
    subtarefas: [] as unknown[],
    estadoDoDia: null,
    historico: [],
  };

  it('"aprendida" sem vistaEm conta 7 dias a partir da criação', () => {
    // Formato v1: sem intervaloDias/proximaRevisao.
    const palavra = {
      id: 'p', blocoId: 'w', texto: 'efêmero', ordem: 1, rotina: false, dataMarcada: null, concluidaEm: null,
      significado: null, exemplo: null, aprendida: true, vistaEm: null, criadoEm: '2026-11-01T10:00:00.000Z',
    };
    const r = validarBackup({ ...base, subtarefas: [palavra] });
    expect(r.ok && r.backup.subtarefas[0]).toMatchObject({ intervaloDias: 7, proximaRevisao: '2026-11-08' });
  });

  it('recusa horário inválido e limita palavras por dia', () => {
    expect(validarBackup({ ...base, config: config({ horarioAcordar: 'manhã' }) }).ok).toBe(false);
    const r = validarBackup({ ...base, config: config({ palavrasPorDia: -3 }) });
    expect(r.ok && r.backup.config.palavrasPorDia).toBe(0);
  });
});
