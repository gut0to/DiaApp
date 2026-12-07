import type { SQLiteDatabase } from 'expo-sqlite';

import type { Subtarefa } from '@/domain/types';

interface LinhaSubtarefa {
  id: string;
  bloco_id: string;
  texto: string;
  ordem: number;
  rotina: number;
  data_marcada: string | null;
  concluida_em: string | null;
  significado: string | null;
  exemplo: string | null;
  vista_em: string | null;
  intervalo_dias: number;
  proxima_revisao: string | null;
  criado_em: string;
}

const daLinha = (l: LinhaSubtarefa): Subtarefa => ({
  id: l.id,
  blocoId: l.bloco_id,
  texto: l.texto,
  ordem: l.ordem,
  rotina: l.rotina === 1,
  dataMarcada: l.data_marcada,
  concluidaEm: l.concluida_em,
  significado: l.significado,
  exemplo: l.exemplo,
  vistaEm: l.vista_em,
  intervaloDias: l.intervalo_dias,
  proximaRevisao: l.proxima_revisao,
  criadoEm: l.criado_em,
});

export const subtarefasRepo = {
  async listar(db: SQLiteDatabase): Promise<Subtarefa[]> {
    const linhas = await db.getAllAsync<LinhaSubtarefa>('SELECT * FROM subtarefas ORDER BY bloco_id, ordem');
    return linhas.map(daLinha);
  },

  async salvar(db: SQLiteDatabase, s: Subtarefa): Promise<void> {
    await db.runAsync(
      `INSERT INTO subtarefas (id, bloco_id, texto, ordem, rotina, data_marcada, concluida_em,
         significado, exemplo, vista_em, intervalo_dias, proxima_revisao, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET bloco_id = excluded.bloco_id, texto = excluded.texto,
         ordem = excluded.ordem, rotina = excluded.rotina, data_marcada = excluded.data_marcada,
         concluida_em = excluded.concluida_em, significado = excluded.significado,
         exemplo = excluded.exemplo, vista_em = excluded.vista_em,
         intervalo_dias = excluded.intervalo_dias, proxima_revisao = excluded.proxima_revisao`,
      [
        s.id,
        s.blocoId,
        s.texto,
        s.ordem,
        s.rotina ? 1 : 0,
        s.dataMarcada,
        s.concluidaEm,
        s.significado,
        s.exemplo,
        s.vistaEm,
        s.intervaloDias,
        s.proximaRevisao,
        s.criadoEm,
      ],
    );
  },

  async atualizarOrdens(db: SQLiteDatabase, itens: { id: string; ordem: number }[]): Promise<void> {
    for (const i of itens) {
      await db.runAsync('UPDATE subtarefas SET ordem = ? WHERE id = ?', [i.ordem, i.id]);
    }
  },

  /** Apaga a subtarefa e a linha dela no estado do dia. O histórico fica (R28). */
  async apagar(db: SQLiteDatabase, id: string): Promise<void> {
    await db.runAsync('DELETE FROM estado_do_dia WHERE subtarefa_id = ?', [id]);
    await db.runAsync('DELETE FROM subtarefas WHERE id = ?', [id]);
  },
};
