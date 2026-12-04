import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Fonte única do "agora" do app. Em modo dev dá para adiantar o relógio
 * (simular a virada do dia) e encurtar o adiamento para testar sem esperar 2 h.
 */
let deslocamentoMs = 0;
let adiarCurtoDev = false;

export function agora(): Date {
  return new Date(Date.now() + deslocamentoMs);
}

export const relogioDev = {
  adiantar(ms: number) {
    if (__DEV__) deslocamentoMs += ms;
  },
  zerar() {
    deslocamentoMs = 0;
  },
  get deslocamentoMs() {
    return deslocamentoMs;
  },
  get adiarCurto() {
    return __DEV__ && adiarCurtoDev;
  },
  set adiarCurto(v: boolean) {
    adiarCurtoDev = __DEV__ && v;
  },
};

/** Minutos do adiamento: 120 sempre; 1 só no atalho de dev. */
export function minutosDeAdiar(padrao: number): number {
  return relogioDev.adiarCurto ? 1 : padrao;
}

/** Re-renderiza periodicamente para a fila ver os adiados que venceram. */
export function useAgora(intervaloMs = 30_000): Date {
  const [d, setD] = useState(agora);
  useEffect(() => {
    const t = setInterval(() => setD(agora()), intervaloMs);
    // Ao voltar do background o intervalo estava parado: atualiza na hora.
    const sub = AppState.addEventListener('change', (e) => {
      if (e === 'active') setD(agora());
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [intervaloMs]);
  return d;
}
