import type { SQLiteDatabase } from 'expo-sqlite';

import type { EstadoDoDia, ItemDoDia, Origem, StatusDoDia } from '@/domain/types';

interface LinhaItem {
  dia: string;
  subtarefa_id: string;
  status: StatusDoDia;
  origem: Origem;
  adiado_ate: string | null;
}

export const estadoRepo = {
  /** O estado do dia mais recente salvo (só existe um dia corrente). */
  async carregar(db: SQLiteDatabase): Promise<EstadoDoDia | null> {
    const dia = await db.getFirstAsync<{ valor: string }>("SELECT valor FROM config WHERE chave = 'diaCorrente'");
    if (!dia) return null;
    const linhas = await db.getAllAsync<LinhaItem>('SELECT * FROM estado_do_dia WHERE dia = ?', [dia.valor]);
    const itens: Record<string, ItemDoDia> = {};
    for (const l of linhas) {
      itens[l.subtarefa_id] = {
        subtarefaId: l.subtarefa_id,
        status: l.status,
        origem: l.origem,
        adiadoAte: l.adiado_ate,
      };
    }
    return { dia: dia.valor, itens };
  },

  /** Substitui o estado do dia inteiro (usado na virada, reconciliação e importação). */
  async substituir(db: SQLiteDatabase, estado: EstadoDoDia): Promise<void> {
    await db.runAsync('DELETE FROM estado_do_dia');
    for (const item of Object.values(estado.itens)) {
      await estadoRepo.salvarItem(db, estado.dia, item);
    }
    await db.runAsync(
      "INSERT INTO config (chave, valor) VALUES ('diaCorrente', ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor",
      [estado.dia],
    );
  },

  async salvarItem(db: SQLiteDatabase, dia: string, item: ItemDoDia): Promise<void> {
    await db.runAsync(
      `INSERT INTO estado_do_dia (dia, subtarefa_id, status, origem, adiado_ate) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(dia, subtarefa_id) DO UPDATE SET status = excluded.status, origem = excluded.origem,
         adiado_ate = excluded.adiado_ate`,
      [dia, item.subtarefaId, item.status, item.origem, item.adiadoAte],
    );
  },
};
