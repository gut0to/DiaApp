import type { SQLiteDatabase } from 'expo-sqlite';

import type { BlocosPulados } from '@/domain/fila';
import { CONFIG_PADRAO, type Config } from '@/domain/types';

const CHAVE = 'config';
const CHAVE_PULADOS = 'blocosPulados';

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

  async carregarPulados(db: SQLiteDatabase): Promise<BlocosPulados | null> {
    const linha = await db.getFirstAsync<{ valor: string }>('SELECT valor FROM config WHERE chave = ?', [CHAVE_PULADOS]);
    if (!linha) return null;
    try {
      const salvo = JSON.parse(linha.valor) as Partial<BlocosPulados>;
      return typeof salvo.dia === 'string' && Array.isArray(salvo.ids) ? { dia: salvo.dia, ids: salvo.ids } : null;
    } catch {
      return null;
    }
  },

  async salvarPulados(db: SQLiteDatabase, pulados: BlocosPulados): Promise<void> {
    await db.runAsync(
      'INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor',
      [CHAVE_PULADOS, JSON.stringify(pulados)],
    );
  },
};
