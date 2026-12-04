import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { migrar } from './migrations';

let promessa: Promise<SQLiteDatabase> | null = null;

/** Abre o banco uma vez só (WAL, chaves estrangeiras) e aplica as migrações. */
export function obterDb(): Promise<SQLiteDatabase> {
  if (!promessa) {
    promessa = (async () => {
      const db = await openDatabaseAsync('desenrola.db');
      await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      await migrar(db);
      return db;
    })();
    promessa.catch(() => {
      promessa = null;
    });
  }
  return promessa;
}
