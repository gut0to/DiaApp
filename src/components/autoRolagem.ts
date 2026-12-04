import { useState } from 'react';
import Animated, {
  measure,
  scrollTo,
  useAnimatedRef,
  useFrameCallback,
  useScrollOffset,
  useSharedValue,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * Rolagem automática enquanto se arrasta um item: com o dedo perto da borda de cima ou
 * de baixo da área visível, a tela rola sozinha (mais rápido quanto mais perto da borda).
 * Roda num "frame callback" do Reanimated, na UI thread, só enquanto há um arraste ativo.
 */
export interface Rolagem {
  ref: AnimatedRef<Animated.ScrollView>;
  /** Deslocamento atual da rolagem (atualizado na UI thread). */
  offset: SharedValue<number>;
  /** Y absoluto (na janela) do dedo durante o arraste. */
  dedoY: SharedValue<number>;
  iniciar(): void;
  parar(): void;
}

const ZONA = 90; // px a partir da borda em que começa a rolar
const VELOCIDADE_MAX = 14; // px por quadro

export function useAutoRolagem() {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(ref);
  const dedoY = useSharedValue(0);
  const alturaConteudo = useSharedValue(0);
  const [rolavel, setRolavel] = useState(true);

  const quadro = useFrameCallback(() => {
    const m = measure(ref);
    if (!m) return;
    const y = dedoY.get();
    const topo = m.pageY;
    const base = m.pageY + m.height;
    let v = 0;
    if (y < topo + ZONA) v = -VELOCIDADE_MAX * Math.min(1, (topo + ZONA - y) / ZONA);
    else if (y > base - ZONA) v = VELOCIDADE_MAX * Math.min(1, (y - (base - ZONA)) / ZONA);
    if (v === 0) return;
    const max = Math.max(0, alturaConteudo.get() - m.height);
    const atual = offset.get();
    const novo = Math.min(Math.max(atual + v, 0), max);
    if (novo !== atual) scrollTo(ref, 0, novo, false);
  }, false);

  const rolagem: Rolagem = {
    ref,
    offset,
    dedoY,
    iniciar() {
      setRolavel(false); // a rolagem manual fica travada durante o arraste
      quadro.setActive(true);
    },
    parar() {
      quadro.setActive(false);
      setRolavel(true);
    },
  };

  /** Props para espalhar no <Animated.ScrollView>. */
  const propsScroll = {
    ref,
    scrollEnabled: rolavel,
    onContentSizeChange: (_w: number, h: number) => alturaConteudo.set(h),
  };

  return { rolagem, propsScroll };
}
