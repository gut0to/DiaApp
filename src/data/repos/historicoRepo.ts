import type { SQLiteDatabase } from 'expo-sqlite';

import type { AcaoHistorico, EventoHistorico } from '@/domain/types';

interface LinhaEvento {
  id: string;
  dia: string;
  em: string;
  acao: AcaoHistorico;
  subtarefa_id: string;
  texto_snapshot: string;
  bloco_nome_snapshot: string;
}

const daLinha = (l: LinhaEvento): EventoHistorico => ({
  id: l.id,
  dia: l.dia,
  em: l.em,
  acao: l.acao,
  subtarefaId: l.subtarefa_id,
  textoSnapshot: l.texto_snapshot,
  blocoNomeSnapshot: l.bloco_nome_snapshot,
});

export const historicoRepo = {
  async listar(db: SQLiteDatabase): Promise<EventoHistorico[]> {
    const linhas = await db.getAllAsync<LinhaEvento>('SELECT * FROM historico ORDER BY dia DESC, em');
    return linhas.map(daLinha);
  },

  async listarDoDia(db: SQLiteDatabase, dia: string): Promise<EventoHistorico[]> {
    const linhas = await db.getAllAsync<LinhaEvento>('SELECT * FROM historico WHERE dia = ? ORDER BY em', [dia]);
    return linhas.map(daLinha);
  },

  /** Insere (ou recria com o mesmo id, no refazer). */
  async salvar(db: SQLiteDatabase, e: EventoHistorico): Promise<void> {
    await db.runAsync(
      `INSERT OR REPLACE INTO historico (id, dia, em, acao, subtarefa_id, texto_snapshot, bloco_nome_snapshot)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [e.id, e.dia, e.em, e.acao, e.subtarefaId, e.textoSnapshot, e.blocoNomeSnapshot],
    );
  },

  async apagar(db: SQLiteDatabase, id: string): Promise<void> {
    await db.runAsync('DELETE FROM historico WHERE id = ?', [id]);
  },
};
