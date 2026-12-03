import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useCores } from '@/theme';

const LARGURA = 92;
const MOLA = { damping: 24, stiffness: 280 };

/** Deslize a linha para a esquerda para revelar "Apagar". */
export function LinhaDeslizavel({
  children,
  onApagar,
  rotulo = 'Apagar',
}: {
  children: ReactNode;
  onApagar: () => void;
  rotulo?: string;
}) {
  const c = useCores();
  const x = useSharedValue(0);
  const inicio = useSharedValue(0);

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-10, 10],
    onActivate: () => {
      'worklet';
      inicio.value = x.value;
    },
    onUpdate: (e) => {
      'worklet';
      x.value = Math.min(0, Math.max(-LARGURA * 1.2, inicio.value + e.translationX));
    },
    onDeactivate: (e) => {
      'worklet';
      const abrir = x.value < -LARGURA / 2 || e.velocityX < -600;
      x.value = withSpring(abrir && e.velocityX < 600 ? -LARGURA : 0, MOLA);
    },
  });

  const frente = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={estilos.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        style={[estilos.fundo, { backgroundColor: c.perigo }]}
        onPress={() => {
          x.set(withSpring(0, MOLA));
          onApagar();
        }}>
        <Text style={estilos.rotulo}>{rotulo}</Text>
      </Pressable>
      <GestureDetector gesture={pan}>
        <Animated.View style={[estilos.frente, { backgroundColor: c.fundo }, frente]}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  fundo: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: LARGURA,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotulo: { color: '#fff', fontWeight: '600', fontSize: 15 },
  frente: { flex: 1 },
});
