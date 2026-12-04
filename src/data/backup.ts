import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { BACKUP_APP, BACKUP_VERSAO, validarBackup, type Backup, type ResultadoValidacao } from '@/domain/backup';

import { blocosRepo } from './repos/blocosRepo';
import { configRepo } from './repos/configRepo';
import { estadoRepo } from './repos/estadoRepo';
import { historicoRepo } from './repos/historicoRepo';
import { subtarefasRepo } from './repos/subtarefasRepo';

export async function gerarBackup(db: SQLiteDatabase, agora: Date): Promise<Backup> {
  const [config, blocos, subtarefas, estadoDoDia, historico] = await Promise.all([
    configRepo.carregar(db),
    blocosRepo.listar(db),
    subtarefasRepo.listar(db),
    estadoRepo.carregar(db),
    historicoRepo.listar(db),
  ]);
  return {
    app: BACKUP_APP,
    versao: BACKUP_VERSAO,
    exportadoEm: agora.toISOString(),
    config,
    blocos,
    subtarefas,
    estadoDoDia,
    historico,
  };
}

/** Gera o JSON e abre a folha de compartilhamento do iOS (salvar em Arquivos, AirDrop…). */
export async function exportarBackup(db: SQLiteDatabase, agora: Date): Promise<void> {
  const backup = await gerarBackup(db, agora);
  const nome = `desenrola-backup-${backup.exportadoEm.slice(0, 10)}.json`;
  const arquivo = new File(Paths.cache, nome);
  if (arquivo.exists) arquivo.delete();
  arquivo.create();
  await arquivo.write(JSON.stringify(backup, null, 2));
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('O compartilhamento não está disponível neste aparelho.');
  }
  await Sharing.shareAsync(arquivo.uri, {
    UTI: 'public.json',
    mimeType: 'application/json', // Android usa o mimeType; no iOS o UTI tem precedência
    dialogTitle: 'Salvar backup do Desenrola',
  });
}

/** Abre o seletor de arquivos e valida o backup escolhido. `null` = usuário cancelou. */
export async function escolherBackup(): Promise<ResultadoValidacao | null> {
  const r = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (r.canceled) return null;
  const asset = r.assets[0];
  if (!asset) return null;
  try {
    const texto = await new File(asset.uri).text();
    return validarBackup(JSON.parse(texto) as unknown);
  } catch {
    return { ok: false, erro: 'Não foi possível ler o arquivo. Ele é um JSON válido?' };
  }
}

/** Substitui tudo pelo conteúdo do backup, numa transação. */
export async function restaurarBackup(db: SQLiteDatabase, b: Backup): Promise<void> {
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.execAsync('DELETE FROM estado_do_dia; DELETE FROM historico; DELETE FROM subtarefas; DELETE FROM blocos; DELETE FROM config;');
    for (const bloco of b.blocos) await blocosRepo.salvar(txn, bloco);
    for (const s of b.subtarefas) await subtarefasRepo.salvar(txn, s);
    for (const e of b.historico) await historicoRepo.salvar(txn, e);
    await configRepo.salvar(txn, b.config);
    if (b.estadoDoDia) await estadoRepo.substituir(txn, b.estadoDoDia);
  });
}
