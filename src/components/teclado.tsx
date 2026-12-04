import { useCallback, useEffect, useRef } from 'react';
import { Keyboard, Platform, TextInput } from 'react-native';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';

const MARGEM = 24; // px de folga entre o campo e o topo do teclado
const ANDROID = Platform.OS === 'android';

/**
 * Teclado no Android: o app desenha a tela inteira, inclusive atrás do teclado ("edge-to-edge",
 * padrão do Android moderno), então a tela NÃO encolhe quando o teclado abre e ele cobre o campo.
 * No iOS o ScrollView resolve sozinho com `automaticallyAdjustKeyboardInsets`.
 *
 * Este hook (só age no Android):
 * - devolve um `espacador` para pôr no fim do conteúdo rolável, da altura do teclado,
 *   para que dê para rolar o último campo para cima dele;
 * - rola a tela até o campo focado ficar visível quando o teclado abre, quando outro campo
 *   recebe o foco e quando o conteúdo cresce (ex.: adicionou uma subtarefa).
 */
export function useTecladoAndroid({ rolarPara, offset }: { rolarPara: (y: number) => void; offset: () => number }) {
  const teclado = useAnimatedKeyboard();
  const topoDoTeclado = useRef<number | null>(null);
  const funcoes = useRef({ rolarPara, offset });
  useEffect(() => {
    funcoes.current = { rolarPara, offset };
  });

  const garantirVisivel = useCallback(() => {
    if (!ANDROID) return;
    // Espera o espaçador crescer e o layout assentar antes de medir.
    setTimeout(() => {
      const topo = topoDoTeclado.current;
      const campo = TextInput.State.currentlyFocusedInput();
      if (topo === null || !campo) return;
      campo.measureInWindow((_x, y, _w, h) => {
        const sobra = y + h + MARGEM - topo;
        if (sobra > 0) funcoes.current.rolarPara(funcoes.current.offset() + sobra);
      });
    }, 80);
  }, []);

  useEffect(() => {
    if (!ANDROID) return;
    const abriu = Keyboard.addListener('keyboardDidShow', (e) => {
      topoDoTeclado.current = e.endCoordinates.screenY;
      garantirVisivel();
    });
    const fechou = Keyboard.addListener('keyboardDidHide', () => {
      topoDoTeclado.current = null;
    });
    return () => {
      abriu.remove();
      fechou.remove();
    };
  }, [garantirVisivel]);

  const estiloEspacador = useAnimatedStyle(() => ({ height: ANDROID ? teclado.height.get() : 0 }));
  const espacador = <Animated.View style={estiloEspacador} />;

  return { espacador, garantirVisivel };
}
