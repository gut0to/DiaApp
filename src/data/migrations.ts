import type { SQLiteDatabase } from 'expo-sqlite';

/** Cada posição = uma versão do schema (PRAGMA user_version). Nunca edite uma migração já lançada. */
const MIGRACOES: string[] = [
  `
  CREATE TABLE IF NOT EXISTS blocos (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('tarefa','aprendizado')),
    ordem REAL NOT NULL,
    dias_semana TEXT NOT NULL DEFAULT '[]',
    criado_em TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subtarefas (
    id TEXT PRIMARY KEY,
    bloco_id TEXT NOT NULL REFERENCES blocos(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    ordem REAL NOT NULL,
    rotina INTEGER NOT NULL DEFAULT 0,
    data_marcada TEXT,
    concluida_em TEXT,
    significado TEXT,
    exemplo TEXT,
    aprendida INTEGER NOT NULL DEFAULT 0,
    vista_em TEXT,
    criado_em TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sub_bloco ON subtarefas(bloco_id, ordem);

  CREATE TABLE IF NOT EXISTS estado_do_dia (
    dia TEXT NOT NULL,
    subtarefa_id TEXT NOT NULL,
    status TEXT NOT NULL,
    origem TEXT NOT NULL,
    adiado_ate TEXT,
    PRIMARY KEY (dia, subtarefa_id)
  );

  CREATE TABLE IF NOT EXISTS historico (
    id TEXT PRIMARY KEY,
    dia TEXT NOT NULL,
    em TEXT NOT NULL,
    acao TEXT NOT NULL,
    subtarefa_id TEXT NOT NULL,
    texto_snapshot TEXT NOT NULL,
    bloco_nome_snapshot TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_hist_dia ON historico(dia);

  CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  `,
  // v2: ícone e cor do bloco.
  `
  ALTER TABLE blocos ADD COLUMN icone TEXT NOT NULL DEFAULT 'tag';
  ALTER TABLE blocos ADD COLUMN cor TEXT NOT NULL DEFAULT 'verde';
  UPDATE blocos SET icone = 'book.closed', cor = 'azul' WHERE tipo = 'aprendizado';
  `,
];

export async function migrar(db: SQLiteDatabase): Promise<void> {
  const linha = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let versao = linha?.user_version ?? 0;
  while (versao < MIGRACOES.length) {
    const sql = MIGRACOES[versao];
    const proxima = versao + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${proxima}`);
    });
    versao = proxima;
  }
}
