import type { SQLiteDatabase } from 'expo-sqlite';

import type { Bloco, TipoBloco } from '@/domain/types';

interface LinhaBloco {
  id: string;
  nome: string;
  tipo: TipoBloco;
  ordem: number;
  dias_semana: string;
  icone: string;
  cor: string;
  rotina_padrao: number;
  data_padrao: number;
  criado_em: string;
}

function lerDias(json: string): number[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((d): d is number => typeof d === 'number') : [];
  } catch {
    return [];
  }
}

const daLinha = (l: LinhaBloco): Bloco => ({
  id: l.id,
  nome: l.nome,
  tipo: l.tipo,
  ordem: l.ordem,
  diasSemana: lerDias(l.dias_semana),
  icone: l.icone,
  cor: l.cor,
  rotinaPadrao: l.rotina_padrao === 1,
  dataPadrao: l.data_padrao === 1,
  criadoEm: l.criado_em,
});

export const blocosRepo = {
  async listar(db: SQLiteDatabase): Promise<Bloco[]> {
    const linhas = await db.getAllAsync<LinhaBloco>('SELECT * FROM blocos ORDER BY ordem');
    return linhas.map(daLinha);
  },

  async salvar(db: SQLiteDatabase, b: Bloco): Promise<void> {
    await db.runAsync(
      `INSERT INTO blocos (id, nome, tipo, ordem, dias_semana, icone, cor, rotina_padrao, data_padrao, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET nome = excluded.nome, tipo = excluded.tipo, ordem = excluded.ordem,
         dias_semana = excluded.dias_semana, icone = excluded.icone, cor = excluded.cor,
         rotina_padrao = excluded.rotina_padrao, data_padrao = excluded.data_padrao`,
      [
        b.id,
        b.nome,
        b.tipo,
        b.ordem,
        JSON.stringify([...b.diasSemana].sort()),
        b.icone,
        b.cor,
        b.rotinaPadrao ? 1 : 0,
        b.dataPadrao ? 1 : 0,
        b.criadoEm,
      ],
    );
  },

  async atualizarOrdens(db: SQLiteDatabase, itens: { id: string; ordem: number }[]): Promise<void> {
    for (const i of itens) {
      await db.runAsync('UPDATE blocos SET ordem = ? WHERE id = ?', [i.ordem, i.id]);
    }
  },

  /** Apaga o bloco; as subtarefas vão junto (ON DELETE CASCADE). O histórico fica. */
  async apagar(db: SQLiteDatabase, id: string): Promise<void> {
    await db.runAsync(
      'DELETE FROM estado_do_dia WHERE subtarefa_id IN (SELECT id FROM subtarefas WHERE bloco_id = ?)',
      [id],
    );
    await db.runAsync('DELETE FROM blocos WHERE id = ?', [id]);
  },
};
