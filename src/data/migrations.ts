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
  // v3: tipo "frase" (recria a tabela para trocar o CHECK), rotina/data padrão do bloco,
  // repetição espaçada das palavras. Roda com foreign_keys desligado (ver migrar()).
  `
  CREATE TABLE blocos_v3 (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('tarefa','aprendizado','frase')),
    ordem REAL NOT NULL,
    dias_semana TEXT NOT NULL DEFAULT '[]',
    criado_em TEXT NOT NULL,
    icone TEXT NOT NULL DEFAULT 'tag',
    cor TEXT NOT NULL DEFAULT 'verde',
    rotina_padrao INTEGER NOT NULL DEFAULT 0,
    data_padrao INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO blocos_v3 (id, nome, tipo, ordem, dias_semana, criado_em, icone, cor, rotina_padrao, data_padrao)
    SELECT id, nome, tipo, ordem, dias_semana, criado_em, icone, cor,
      CASE WHEN lower(trim(nome)) = 'rotina' THEN 1 ELSE 0 END,
      CASE WHEN lower(trim(nome)) = 'agenda' THEN 1 ELSE 0 END
    FROM blocos;
  DROP TABLE blocos;
  ALTER TABLE blocos_v3 RENAME TO blocos;

  ALTER TABLE subtarefas ADD COLUMN intervalo_dias INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE subtarefas ADD COLUMN proxima_revisao TEXT;
  UPDATE subtarefas SET intervalo_dias = 7, proxima_revisao = date(substr(vista_em, 1, 10), '+7 day')
    WHERE aprendida = 1 AND vista_em IS NOT NULL;
  UPDATE subtarefas SET intervalo_dias = 1, proxima_revisao = date(substr(vista_em, 1, 10), '+1 day')
    WHERE aprendida = 0 AND vista_em IS NOT NULL;
  UPDATE estado_do_dia SET origem = 'revisao'
    WHERE origem = 'aprendizado' AND subtarefa_id IN (SELECT id FROM subtarefas WHERE vista_em IS NOT NULL);
  `,
  // v4: palavras marcadas "Já aprendi" no editor sem nunca terem sido vistas ficaram como novas no v3.
  `
  UPDATE subtarefas SET intervalo_dias = 7, proxima_revisao = date('now', 'localtime', '+7 day')
    WHERE aprendida = 1 AND proxima_revisao IS NULL;
  `,
];

export async function migrar(db: SQLiteDatabase): Promise<void> {
  const linha = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const versao = linha?.user_version ?? 0;
  if (versao >= MIGRACOES.length) return;
  // Recriar a tabela de blocos com as chaves estrangeiras ligadas apagaria as subtarefas
  // (ON DELETE CASCADE). O PRAGMA só vale fora de transação.
  await db.execAsync('PRAGMA foreign_keys = OFF');
  try {
    await aplicar(db, versao);
  } finally {
    await db.execAsync('PRAGMA foreign_keys = ON');
  }
}

async function aplicar(db: SQLiteDatabase, inicio: number): Promise<void> {
  let versao = inicio;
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
