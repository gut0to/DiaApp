import * as Haptics from 'expo-haptics';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useCores } from '@/theme';

import { Icone } from './ui';

/**
 * Lista reordenável por arrastar, feita à mão com long-press/pan do Gesture Handler 3
 * + Reanimated 4 (as libs prontas ainda não garantem compatibilidade com GH3).
 * Arrasta-se pela alça (≡) à direita; as outras linhas abrem espaço enquanto você move.
 * Linhas de altura fixa: simples e previsível.
 */
interface Props<T extends { id: string }> {
  itens: T[];
  alturaItem: number;
  renderItem: (item: T, alca: ReactNode) => ReactNode;
  onMover: (id: string, destino: number) => void;
}

const MOLA = { damping: 22, stiffness: 260, mass: 0.6 };

function vibrarLeve() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}
function vibrarSelecao() {
  void Haptics.selectionAsync();
}

export function ListaArrastavel<T extends { id: string }>({ itens, alturaItem, renderItem, onMover }: Props<T>) {
  const posicoes = useSharedValue<Record<string, number>>({});
  const chave = itens.map((i) => i.id).join('|');

  useEffect(() => {
    const mapa: Record<string, number> = {};
    chave.split('|').forEach((id, idx) => {
      if (id) mapa[id] = idx;
    });
    posicoes.set(mapa);
  }, [chave, posicoes]);

  return (
    <View style={{ height: itens.length * alturaItem }}>
      {itens.map((item, idx) => (
        <Linha
          key={item.id}
          id={item.id}
          indiceInicial={idx}
          quantidade={itens.length}
          altura={alturaItem}
          posicoes={posicoes}
          onMover={onMover}
          render={(alca) => renderItem(item, alca)}
        />
      ))}
    </View>
  );
}

function Linha({
  id,
  indiceInicial,
  quantidade,
  altura,
  posicoes,
  onMover,
  render,
}: {
  id: string;
  indiceInicial: number;
  quantidade: number;
  altura: number;
  posicoes: SharedValue<Record<string, number>>;
  onMover: (id: string, destino: number) => void;
  render: (alca: ReactNode) => ReactNode;
}) {
  const c = useCores();
  const topo = useSharedValue(indiceInicial * altura);
  const inicio = useSharedValue(0);
  const ativo = useSharedValue(false);

  useAnimatedReaction(
    () => posicoes.value[id],
    (pos, anterior) => {
      if (pos === undefined || pos === anterior || ativo.value) return;
      topo.value = anterior === undefined || anterior === null ? pos * altura : withSpring(pos * altura, MOLA);
    },
  );

  const pan = usePanGesture({
    minDistance: 1,
    onActivate: () => {
      'worklet';
      ativo.value = true;
      inicio.value = topo.value;
      scheduleOnRN(vibrarLeve);
    },
    onUpdate: (e) => {
      'worklet';
      const max = (quantidade - 1) * altura;
      topo.value = Math.min(Math.max(inicio.value + e.translationY, -altura * 0.3), max + altura * 0.3);
      const novo = Math.min(Math.max(Math.round(topo.value / altura), 0), quantidade - 1);
      const atual = posicoes.value[id];
      if (atual === undefined || novo === atual) return;
      const mapa = { ...posicoes.value };
      for (const k of Object.keys(mapa)) {
        if (mapa[k] === novo) mapa[k] = atual;
      }
      mapa[id] = novo;
      posicoes.value = mapa;
      scheduleOnRN(vibrarSelecao);
    },
    onFinalize: () => {
      'worklet';
      if (!ativo.value) return;
      ativo.value = false;
      const destino = posicoes.value[id] ?? 0;
      topo.value = withSpring(destino * altura, MOLA);
      scheduleOnRN(onMover, id, destino);
    },
  });

  const estilo = useAnimatedStyle(() => ({
    top: topo.value,
    zIndex: ativo.value ? 10 : 0,
    transform: [{ scale: withSpring(ativo.value ? 1.03 : 1, MOLA) }],
    shadowOpacity: withSpring(ativo.value ? 0.18 : 0, MOLA),
  }));

  const alca = (
    <GestureDetector gesture={pan}>
      <Animated.View style={estilos.alca} accessibilityLabel="Arrastar para reordenar" accessibilityRole="adjustable">
        <Icone nome="line.3.horizontal" tamanho={18} cor={c.textoFraco} />
      </Animated.View>
    </GestureDetector>
  );

  return <Animated.View style={[estilos.linha, { height: altura }, estilo]}>{render(alca)}</Animated.View>;
}

const estilos = StyleSheet.create({
  linha: {
    position: 'absolute',
    left: 0,
    right: 0,
    shadowColor: '#000',
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  alca: { paddingHorizontal: 14, height: '100%', justifyContent: 'center' },
});
