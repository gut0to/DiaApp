import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Rolagem } from './autoRolagem';

/**
 * Grade de cards reordenável: segure um card (long-press) e arraste.
 * Os outros abrem espaço enquanto você move. Células de tamanho fixo.
 * `fixosNoInicio` são células que não se movem (ex.: card Hoje); `fim` vai na última célula.
 */
interface Props<T extends { id: string }> {
  itens: T[];
  colunas?: number;
  alturaCelula: number;
  espaco: number;
  fixosNoInicio?: ReactNode[];
  fim?: ReactNode;
  renderItem: (item: T) => ReactNode;
  onMover: (id: string, destino: number) => void;
  /** Rolagem da tela que contém a grade (rola sozinha perto das bordas). */
  rolagem?: Rolagem;
}

const MOLA = { damping: 22, stiffness: 240, mass: 0.7 };

function vibrarForte() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}
function vibrarSelecao() {
  void Haptics.selectionAsync();
}

export function GradeArrastavel<T extends { id: string }>({
  itens,
  colunas = 2,
  alturaCelula,
  espaco,
  fixosNoInicio = [],
  fim,
  renderItem,
  onMover,
  rolagem,
}: Props<T>) {
  const [largura, setLargura] = useState(0);
  const posicoes = useSharedValue<Record<string, number>>({});
  const chave = itens.map((i) => i.id).join('|');
  const fixos = fixosNoInicio.length;
  const larguraCelula = largura > 0 ? (largura - espaco * (colunas - 1)) / colunas : 0;
  const totalCelulas = fixos + itens.length + (fim ? 1 : 0);
  const linhas = Math.ceil(totalCelulas / colunas);
  const geo = { colunas, larguraCelula, alturaCelula, espaco, fixos };

  useEffect(() => {
    const mapa: Record<string, number> = {};
    chave.split('|').forEach((id, idx) => {
      if (id) mapa[id] = idx;
    });
    posicoes.set(mapa);
  }, [chave, posicoes]);

  const xy = (slot: number) => ({
    left: (slot % colunas) * (larguraCelula + espaco),
    top: Math.floor(slot / colunas) * (alturaCelula + espaco),
  });

  return (
    <View
      onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
      style={{ height: linhas > 0 ? linhas * alturaCelula + (linhas - 1) * espaco : 0 }}>
      {largura > 0 ? (
        <>
          {fixosNoInicio.map((no, i) => (
            <View key={`fixo-${i}`} style={{ position: 'absolute', width: larguraCelula, height: alturaCelula, ...xy(i) }}>
              {no}
            </View>
          ))}
          {itens.map((item, idx) => (
            <Celula
              key={item.id}
              id={item.id}
              indiceInicial={idx}
              quantidade={itens.length}
              geo={geo}
              posicoes={posicoes}
              onMover={onMover}
              rolagem={rolagem}>
              {renderItem(item)}
            </Celula>
          ))}
          {fim ? (
            <View
              style={{ position: 'absolute', width: larguraCelula, height: alturaCelula, ...xy(fixos + itens.length) }}>
              {fim}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

interface Geo {
  colunas: number;
  larguraCelula: number;
  alturaCelula: number;
  espaco: number;
  fixos: number;
}

function posDoSlot(slot: number, g: Geo) {
  'worklet';
  return {
    x: (slot % g.colunas) * (g.larguraCelula + g.espaco),
    y: Math.floor(slot / g.colunas) * (g.alturaCelula + g.espaco),
  };
}

function Celula({
  id,
  indiceInicial,
  quantidade,
  geo,
  posicoes,
  onMover,
  rolagem,
  children,
}: {
  id: string;
  indiceInicial: number;
  quantidade: number;
  geo: Geo;
  posicoes: SharedValue<Record<string, number>>;
  onMover: (id: string, destino: number) => void;
  rolagem?: Rolagem;
  children: ReactNode;
}) {
  const inicial = posDoSlot(indiceInicial + geo.fixos, geo);
  const x = useSharedValue(inicial.x);
  const y = useSharedValue(inicial.y);
  const inicioX = useSharedValue(0);
  const inicioY = useSharedValue(0);
  const ativo = useSharedValue(false);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const offsetInicio = useSharedValue(0);
  const semRolagem = useSharedValue(0);
  const offset = rolagem?.offset ?? semRolagem;
  const dedoY = rolagem?.dedoY;
  const iniciarRolagem = rolagem?.iniciar;
  const pararRolagem = rolagem?.parar;

  /** Posição = início + dedo + quanto a tela rolou desde que o arraste começou. */
  const atualizar = () => {
    'worklet';
    x.set(inicioX.get() + tx.get());
    y.set(inicioY.get() + ty.get() + (offset.get() - offsetInicio.get()));
    const col = Math.min(Math.max(Math.round(x.get() / (geo.larguraCelula + geo.espaco)), 0), geo.colunas - 1);
    const lin = Math.max(Math.round(y.get() / (geo.alturaCelula + geo.espaco)), 0);
    const novo = Math.min(Math.max(lin * geo.colunas + col - geo.fixos, 0), quantidade - 1);
    const mapa = posicoes.get();
    const atual = mapa[id];
    if (atual === undefined || novo === atual) return;
    // Move (não troca): tira da posição atual e insere na nova.
    const ordem = Object.keys(mapa).sort((a, b) => mapa[a] - mapa[b]);
    ordem.splice(atual, 1);
    ordem.splice(novo, 0, id);
    const novoMapa: Record<string, number> = {};
    ordem.forEach((k, i) => {
      novoMapa[k] = i;
    });
    posicoes.set(novoMapa);
    scheduleOnRN(vibrarSelecao);
  };

  // A tela rolou sozinha com o dedo parado: o card acompanha.
  useAnimatedReaction(
    () => offset.get(),
    (atual, anterior) => {
      if (ativo.get() && atual !== anterior) atualizar();
    },
  );

  useAnimatedReaction(
    () => posicoes.get()[id],
    (pos, anterior) => {
      if (pos === undefined || ativo.get()) return;
      const p = posDoSlot(pos + geo.fixos, geo);
      if (anterior === undefined || anterior === null) {
        x.set(p.x);
        y.set(p.y);
      } else {
        x.set(withSpring(p.x, MOLA));
        y.set(withSpring(p.y, MOLA));
      }
    },
    [geo.larguraCelula],
  );

  // Recalcula a posição quando a largura muda (rotação, primeiro layout).
  useEffect(() => {
    const pos = posicoes.get()[id] ?? indiceInicial;
    const p = posDoSlot(pos + geo.fixos, geo);
    x.set(p.x);
    y.set(p.y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.larguraCelula]);

  const pan = usePanGesture({
    activateAfterLongPress: 350,
    cancelsJSResponder: true,
    onActivate: (e) => {
      'worklet';
      ativo.set(true);
      inicioX.set(x.get());
      inicioY.set(y.get());
      tx.set(0);
      ty.set(0);
      offsetInicio.set(offset.get());
      if (dedoY) dedoY.set(e.absoluteY);
      if (iniciarRolagem) scheduleOnRN(iniciarRolagem);
      scheduleOnRN(vibrarForte);
    },
    onUpdate: (e) => {
      'worklet';
      tx.set(e.translationX);
      ty.set(e.translationY);
      if (dedoY) dedoY.set(e.absoluteY);
      atualizar();
    },
    onFinalize: () => {
      'worklet';
      if (!ativo.get()) return;
      ativo.set(false);
      if (pararRolagem) scheduleOnRN(pararRolagem);
      const destino = posicoes.get()[id] ?? 0;
      const p = posDoSlot(destino + geo.fixos, geo);
      x.set(withSpring(p.x, MOLA));
      y.set(withSpring(p.y, MOLA));
      scheduleOnRN(onMover, id, destino);
    },
  });

  const estilo = useAnimatedStyle(() => ({
    left: x.get(),
    top: y.get(),
    zIndex: ativo.get() ? 10 : 0,
    transform: [{ scale: withSpring(ativo.get() ? 1.05 : 1, MOLA) }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ position: 'absolute', width: geo.larguraCelula, height: geo.alturaCelula }, estilo]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
