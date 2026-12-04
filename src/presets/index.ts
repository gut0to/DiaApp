import type { PalavraNova } from '@/state/appStore';

import palavras from './palavras-pt.json';

/** Preset de palavras do português (vocabulário culto do dia a dia). */
export const PRESET_PALAVRAS_PT: PalavraNova[] = palavras.map((p) => ({
  texto: p.texto,
  significado: p.significado,
  exemplo: p.exemplo,
}));
