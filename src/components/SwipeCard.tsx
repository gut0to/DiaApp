import * as Haptics from 'expo-haptics';
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  Extrapolation,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { rotuloDoGesto } from '@/domain/acoes';
import type { Gesto, TipoBloco } from '@/domain/types';
import { raio, useCores } from '@/theme';

export interface SwipeCardRef {
  /** Lança o card na direção do gesto (usado pelos botões). */
  lancar(gesto: Gesto): void;
}

const LIMIAR = 110;
const VELOCIDADE = 900;
const MOLA = { damping: 18, stiffness: 220 };

function direcaoDe(x: number, y: number, limiar: number): Gesto | null {
  'worklet';
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (Math.max(ax, ay) < limiar) return null;
  if (ax >= ay) return x > 0 ? 'direita' : 'esquerda';
  return y > 0 ? 'baixo' : 'cima';
}

function vibrarLimiar() {
  void Haptics.selectionAsync();
}

export function SwipeCard({
  ref,
  tipo,
  frente,
  verso,
  onDecidir,
  onEditar,
  desabilitado,
}: {
  ref?: Ref<SwipeCardRef>;
  tipo: TipoBloco;
  frente: ReactNode;
  /** Verso (palavra: significado e exemplo). Toque vira o card. */
  verso?: ReactNode;
  /** Gestos que decidem o card: cima, esquerda e direita (e "baixo" pelos botões). */
  onDecidir: (gesto: Gesto) => void;
  /** Deslizar para baixo abre a edição; o card volta ao centro. */
  onEditar: () => void;
  desabilitado?: boolean;
}) {
  const c = useCores();
  const { width: W, height: H } = useWindowDimensions();
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const passou = useSharedValue<Gesto | null>(null);
  const giro = useSharedValue(0);
  const [virado, setVirado] = useState(false);
  const seguranca = useRef<ReturnType<typeof setTimeout> | null>(null);
  const desabilitadoRef = useRef(desabilitado);
  useEffect(() => {
    desabilitadoRef.current = desabilitado;
  }, [desabilitado]);

  // O card troca de key a cada decisão: ao desmontar, a rede de segurança não pode mais disparar.
  useEffect(
    () => () => {
      if (seguranca.current) clearTimeout(seguranca.current);
    },
    [],
  );

  function concluir(gesto: Gesto) {
    void Haptics.notificationAsync(
      gesto === 'direita' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
    onDecidir(gesto);
    // Rede de segurança: se a decisão não trocar o card (falhou ou o mesmo card continua
    // na frente), ele volta ao centro em vez de ficar preso fora da tela. Enquanto a decisão
    // ainda está gravando (`desabilitado`), espera mais um pouco antes de devolver.
    if (seguranca.current) clearTimeout(seguranca.current);
    const devolver = () => {
      if (desabilitadoRef.current) {
        seguranca.current = setTimeout(devolver, 300);
        return;
      }
      tx.set(withSpring(0));
      ty.set(withSpring(0));
      passou.set(null);
    };
    seguranca.current = setTimeout(devolver, 700);
  }

  function editar() {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onEditar();
  }

  function alternarVirado() {
    if (!verso) return;
    const novo = !virado;
    setVirado(novo);
    giro.set(withTiming(novo ? 1 : 0, { duration: 320 }));
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  const alvo = (g: Gesto) => {
    'worklet';
    if (g === 'esquerda') return { x: -W * 1.4, y: 0 };
    if (g === 'direita') return { x: W * 1.4, y: 0 };
    if (g === 'cima') return { x: 0, y: -H };
    return { x: 0, y: H };
  };

  useImperativeHandle(ref, () => ({
    lancar(gesto: Gesto) {
      if (desabilitado) return;
      const a = alvo(gesto);
      tx.set(withTiming(a.x, { duration: 240 }));
      ty.set(
        withTiming(a.y, { duration: 240 }, (fim) => {
          'worklet';
          if (fim) scheduleOnRN(concluir, gesto);
        }),
      );
    },
  }));

  const pan = usePanGesture({
    enabled: !desabilitado,
    onUpdate: (e) => {
      'worklet';
      tx.set(e.translationX);
      ty.set(e.translationY);
      const d = direcaoDe(e.translationX, e.translationY, LIMIAR);
      if (d !== passou.get()) {
        passou.set(d);
        if (d) scheduleOnRN(vibrarLimiar);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      let d = direcaoDe(e.translationX, e.translationY, LIMIAR);
      if (!d) {
        const porVelocidade = direcaoDe(e.velocityX, e.velocityY, VELOCIDADE);
        if (porVelocidade && direcaoDe(e.translationX, e.translationY, 30) === porVelocidade) d = porVelocidade;
      }
      passou.set(null);
      if (!d || d === 'baixo') {
        tx.set(withSpring(0, MOLA));
        ty.set(withSpring(0, MOLA));
        if (d === 'baixo') scheduleOnRN(editar);
        return;
      }
      const a = alvo(d);
      const final = d;
      tx.set(withTiming(a.x, { duration: 200 }));
      ty.set(
        withTiming(a.y, { duration: 200 }, (fim) => {
          'worklet';
          if (fim) scheduleOnRN(concluir, final);
        }),
      );
    },
  });

  const tap = useTapGesture({
    enabled: !desabilitado && !!verso,
    onActivate: () => {
      'worklet';
      scheduleOnRN(alternarVirado);
    },
  });

  const gesto = useCompetingGestures(pan, tap);

  const estiloCard = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.get() },
      { translateY: ty.get() },
      { rotate: `${interpolate(tx.get(), [-W, W], [-10, 10], Extrapolation.CLAMP)}deg` },
    ],
  }));

  const estiloFrente = useAnimatedStyle(() => ({
    transform: [{ perspective: 900 }, { rotateY: `${giro.get() * 180}deg` }],
    opacity: giro.get() < 0.5 ? 1 : 0,
  }));
  const estiloVerso = useAnimatedStyle(() => ({
    transform: [{ perspective: 900 }, { rotateY: `${giro.get() * 180 - 180}deg` }],
    opacity: giro.get() >= 0.5 ? 1 : 0,
  }));

  // boxShadow funciona no iOS e no Android (os props shadow* são só do iOS).
  const faceBase = [
    estilos.face,
    { backgroundColor: c.superficie, boxShadow: c.sombra === 'rgba(0, 0, 0, 0)' ? 'none' : '0px 10px 24px rgba(0, 0, 0, 0.1)' },
  ];

  return (
    <GestureDetector gesture={gesto}>
      <Animated.View style={[estilos.card, estiloCard]}>
        <Animated.View style={[...faceBase, estiloFrente]}>{frente}</Animated.View>
        {verso ? <Animated.View style={[...faceBase, estilos.verso, estiloVerso]}>{verso}</Animated.View> : null}
        {(['cima', 'esquerda', 'direita', 'baixo'] as const).map((g) => (
          <Selo
            key={g}
            gesto={g}
            rotulo={g === 'baixo' ? 'Editar' : rotuloDoGesto(g, tipo)}
            cor={g === 'baixo' ? c.texto : c.acoes[g]}
            tx={tx}
            ty={ty}
          />
        ))}
      </Animated.View>
    </GestureDetector>
  );
}

/** Selo da ação que aparece no card conforme ele se aproxima do limiar. */
function Selo({
  gesto,
  rotulo,
  cor,
  tx,
  ty,
}: {
  gesto: Gesto;
  rotulo: string;
  cor: string;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
}) {
  const estilo = useAnimatedStyle(() => {
    const x = tx.get();
    const y = ty.get();
    const horizontal = Math.abs(x) >= Math.abs(y);
    let p = 0;
    if (gesto === 'direita' && horizontal) p = x;
    else if (gesto === 'esquerda' && horizontal) p = -x;
    else if (gesto === 'baixo' && !horizontal) p = y;
    else if (gesto === 'cima' && !horizontal) p = -y;
    return {
      opacity: interpolate(p, [20, LIMIAR], [0, 1], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(p, [20, LIMIAR], [0.85, 1], Extrapolation.CLAMP) }],
    };
  });
  const posicao =
    gesto === 'direita'
      ? estilos.seloEsquerda
      : gesto === 'esquerda'
        ? estilos.seloDireita
        : gesto === 'cima'
          ? estilos.seloBaixo
          : estilos.seloTopo;
  return (
    <Animated.View pointerEvents="none" style={[estilos.selo, posicao, { borderColor: cor }, estilo]}>
      <Text style={[estilos.seloTexto, { color: cor }]}>{rotulo}</Text>
    </Animated.View>
  );
}

export function CardConteudo({ children }: { children: ReactNode }) {
  return <View style={estilos.conteudo}>{children}</View>;
}

const estilos = StyleSheet.create({
  card: { width: '100%', aspectRatio: 0.78, maxHeight: 520 },
  face: {
    ...StyleSheet.absoluteFill,
    borderRadius: raio.card,
    borderCurve: 'continuous',
    backfaceVisibility: 'hidden',
  },
  verso: {},
  conteudo: { flex: 1, padding: 28, justifyContent: 'center' },
  selo: {
    position: 'absolute',
    borderWidth: 2.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  seloTexto: { fontSize: 20, fontWeight: '600' },
  seloEsquerda: { top: 28, left: 24 },
  seloDireita: { top: 28, right: 24 },
  seloTopo: { top: 28, alignSelf: 'center' },
  seloBaixo: { bottom: 28, alignSelf: 'center' },
});
