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

import type { Rolagem } from './autoRolagem';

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
  /** Rolagem da tela que contém a lista (rola sozinha perto das bordas). */
  rolagem?: Rolagem;
}

const MOLA = { damping: 22, stiffness: 260, mass: 0.6 };

function vibrarLeve() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}
function vibrarSelecao() {
  void Haptics.selectionAsync();
}

export function ListaArrastavel<T extends { id: string }>({ itens, alturaItem, renderItem, onMover, rolagem }: Props<T>) {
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
          rolagem={rolagem}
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
  rolagem,
  render,
}: {
  id: string;
  indiceInicial: number;
  quantidade: number;
  altura: number;
  posicoes: SharedValue<Record<string, number>>;
  onMover: (id: string, destino: number) => void;
  rolagem?: Rolagem;
  render: (alca: ReactNode) => ReactNode;
}) {
  const c = useCores();
  const topo = useSharedValue(indiceInicial * altura);
  const inicio = useSharedValue(0);
  const ativo = useSharedValue(false);
  const translacao = useSharedValue(0);
  const offsetInicio = useSharedValue(0);
  const semRolagem = useSharedValue(0);
  const offset = rolagem?.offset ?? semRolagem;
  const dedoY = rolagem?.dedoY;
  const iniciarRolagem = rolagem?.iniciar;
  const pararRolagem = rolagem?.parar;

  /** Posição = início + dedo + quanto a tela rolou desde que o arraste começou. */
  const atualizar = () => {
    'worklet';
    const max = (quantidade - 1) * altura;
    const bruto = inicio.get() + translacao.get() + (offset.get() - offsetInicio.get());
    topo.set(Math.min(Math.max(bruto, -altura * 0.3), max + altura * 0.3));
    const novo = Math.min(Math.max(Math.round(topo.get() / altura), 0), quantidade - 1);
    const atual = posicoes.get()[id];
    if (atual === undefined || novo === atual) return;
    const mapa = { ...posicoes.get() };
    for (const k of Object.keys(mapa)) {
      if (mapa[k] === novo) mapa[k] = atual;
    }
    mapa[id] = novo;
    posicoes.set(mapa);
    scheduleOnRN(vibrarSelecao);
  };

  // A tela rolou sozinha com o dedo parado: o item acompanha.
  useAnimatedReaction(
    () => offset.get(),
    (atual, anterior) => {
      if (ativo.get() && atual !== anterior) atualizar();
    },
  );

  useAnimatedReaction(
    () => posicoes.get()[id],
    (pos, anterior) => {
      if (pos === undefined || pos === anterior || ativo.get()) return;
      topo.set(anterior === undefined || anterior === null ? pos * altura : withSpring(pos * altura, MOLA));
    },
  );

  const pan = usePanGesture({
    minDistance: 1,
    onActivate: (e) => {
      'worklet';
      ativo.set(true);
      inicio.set(topo.get());
      translacao.set(0);
      offsetInicio.set(offset.get());
      if (dedoY) dedoY.set(e.absoluteY);
      if (iniciarRolagem) scheduleOnRN(iniciarRolagem);
      scheduleOnRN(vibrarLeve);
    },
    onUpdate: (e) => {
      'worklet';
      translacao.set(e.translationY);
      if (dedoY) dedoY.set(e.absoluteY);
      atualizar();
    },
    onFinalize: () => {
      'worklet';
      if (!ativo.get()) return;
      ativo.set(false);
      if (pararRolagem) scheduleOnRN(pararRolagem);
      const destino = posicoes.get()[id] ?? 0;
      topo.set(withSpring(destino * altura, MOLA));
      scheduleOnRN(onMover, id, destino);
    },
  });

  const estilo = useAnimatedStyle(() => ({
    top: topo.get(),
    zIndex: ativo.get() ? 10 : 0,
    transform: [{ scale: withSpring(ativo.get() ? 1.03 : 1, MOLA) }],
    // boxShadow vale nos dois sistemas; troca na hora (a escala já anima o "levantar").
    boxShadow: ativo.get() ? '0px 6px 12px rgba(0, 0, 0, 0.18)' : 'none',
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
  },
  alca: { paddingHorizontal: 16, height: '100%', justifyContent: 'center' },
});
