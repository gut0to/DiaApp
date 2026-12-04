import { Alert } from 'react-native';

import { useApp } from '@/state/appStore';
import { plural } from '@/util/formato';

import { PRESET_PALAVRAS_PT } from './index';

/** Importa o preset pt-BR para o bloco (sem duplicar) e avisa quantas entraram. */
export async function importarPresetNoBloco(blocoId: string): Promise<void> {
  const n = await useApp.getState().importarPalavras(blocoId, PRESET_PALAVRAS_PT);
  Alert.alert(
    n > 0 ? 'Preset importado' : 'Nada novo',
    n > 0
      ? `${plural(n, 'palavra adicionada', 'palavras adicionadas')}.`
      : 'Todas as palavras do preset já estão neste bloco.',
  );
}
