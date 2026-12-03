import type { SQLiteDatabase } from 'expo-sqlite';

import { CONFIG_PADRAO, type Config } from '@/domain/types';

const CHAVE = 'config';

export const configRepo = {
  async carregar(db: SQLiteDatabase): Promise<Config> {
    const linha = await db.getFirstAsync<{ valor: string }>('SELECT valor FROM config WHERE chave = ?', [CHAVE]);
    if (!linha) return { ...CONFIG_PADRAO };
    try {
      const salvo = JSON.parse(linha.valor) as Partial<Config>;
      return { ...CONFIG_PADRAO, ...salvo };
    } catch {
      return { ...CONFIG_PADRAO };
    }
  },

  async salvar(db: SQLiteDatabase, config: Config): Promise<void> {
    await db.runAsync(
      'INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor',
      [CHAVE, JSON.stringify(config)],
    );
  },
};
