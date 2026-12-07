import { useCallback, useEffect, useRef } from 'react';
import { Keyboard, Platform, TextInput } from 'react-native';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';

const MARGEM = 24; // px de folga entre o campo e o topo do teclado
const ANDROID = Platform.OS === 'android';
// Mede de novo depois que o layout assenta (lista cresceu, espaçador cresceu, inset do iOS mudou).
const ESPERAS = [60, 260];

/**
 * Mantém o campo focado acima do teclado, nos dois sistemas.
 *
 * - Android: o app desenha a tela inteira, inclusive atrás do teclado ("edge-to-edge", padrão do
 *   Android moderno), então a tela NÃO encolhe quando o teclado abre. O hook devolve um
 *   `espacador` (da altura do teclado) para pôr no fim do conteúdo rolável.
 * - iOS: o ScrollView ganha espaço com `automaticallyAdjustKeyboardInsets`, mas só rola até o
 *   campo quando ele recebe o foco, não quando a lista cresce embaixo do teclado.
 *
 * Por isso `garantirVisivel` rola até o campo focado quando o teclado abre, quando outro campo
 * recebe o foco e quando o conteúdo cresce (ex.: adicionou várias subtarefas seguidas).
 */
export function useTeclado({ rolarPara, offset }: { rolarPara: (y: number) => void; offset: () => number }) {
  const teclado = useAnimatedKeyboard();
  const topoDoTeclado = useRef<number | null>(null);
  const funcoes = useRef({ rolarPara, offset });
  useEffect(() => {
    funcoes.current = { rolarPara, offset };
  });

  const medirERolar = useCallback(() => {
    const topo = topoDoTeclado.current;
    const campo = TextInput.State.currentlyFocusedInput();
    if (topo === null || !campo) return;
    campo.measureInWindow((_x, y, _w, h) => {
      const sobra = y + h + MARGEM - topo;
      if (sobra > 1) funcoes.current.rolarPara(funcoes.current.offset() + sobra);
    });
  }, []);

  const garantirVisivel = useCallback(() => {
    for (const ms of ESPERAS) setTimeout(medirERolar, ms);
  }, [medirERolar]);

  useEffect(() => {
    const abriu = Keyboard.addListener('keyboardDidShow', (e) => {
      topoDoTeclado.current = e.endCoordinates.screenY;
      garantirVisivel();
    });
    const mudou = Keyboard.addListener('keyboardDidChangeFrame', (e) => {
      if (topoDoTeclado.current !== null) topoDoTeclado.current = e.endCoordinates.screenY;
    });
    const fechou = Keyboard.addListener('keyboardDidHide', () => {
      topoDoTeclado.current = null;
    });
    return () => {
      abriu.remove();
      mudou.remove();
      fechou.remove();
    };
  }, [garantirVisivel]);

  const estiloEspacador = useAnimatedStyle(() => ({ height: ANDROID ? teclado.height.get() : 0 }));
  const espacador = <Animated.View style={estiloEspacador} />;

  return { espacador, garantirVisivel };
}
