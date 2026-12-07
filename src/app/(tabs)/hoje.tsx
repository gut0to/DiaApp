import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, useColorScheme, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FraseDoDia } from '@/components/FraseDoDia';
import { Botao, Cabecalho, Icone, Texto, Vazio } from '@/components/ui';
import { listaDinamico } from '@/domain/dinamico';
import type { Subtarefa } from '@/domain/types';
import { useApp } from '@/state/appStore';
import { useAgora } from '@/state/relogio';
import { useFila } from '@/state/selecoes';
import { espaco, raio, sombraCard, useCores } from '@/theme';
import { corDoBloco, iconeDoBloco } from '@/theme/icones';
import { plural } from '@/util/formato';

export default function HojeTela() {
  const c = useCores();
  const esquema = useColorScheme() === 'dark' ? 'dark' : 'light';
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const agora = useAgora();
  const fila = useFila(agora);
  const estado = useApp((s) => s.estado);
  const blocos = useApp((s) => s.blocos);
  const subtarefas = useApp((s) => s.subtarefas);
  const eventosDoDia = useApp((s) => s.eventosDoDia);

  const { pendentes, grupos } = useMemo(
    () => listaDinamico(estado, blocos, subtarefas, eventosDoDia),
    [estado, blocos, subtarefas, eventosDoDia],
  );

  function alternar(sub: Subtarefa, feito: boolean) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (feito) void useApp.getState().desmarcarFeitoHoje(sub.id);
    else void useApp.getState().marcarFeitoHoje(sub.id);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.fundo }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 100 }}>
      <Cabecalho
        titulo="Dinâmico"
        sub={pendentes > 0 ? `${plural(pendentes, 'coisa tem', 'coisas têm')} que sair hoje` : 'tem que sair hoje'}
      />
      <FraseDoDia style={{ paddingHorizontal: espaco.l, marginBottom: espaco.m }} />

      {grupos.length === 0 ? (
        <Vazio titulo="Nada pendente pra hoje." texto="Nos cards, jogue pra cima o que tem que sair hoje.">
          {fila.length > 0 ? (
            <Botao titulo={`Continuar cards (${fila.length})`} icone="play.fill" variante="primario" onPress={() => router.push('/cards')} />
          ) : null}
        </Vazio>
      ) : (
        <>
          {grupos.map((g) => (
            <View key={g.bloco.id} style={[estilos.grupo, { backgroundColor: c.superficie, ...sombraCard(c) }]}>
              <View style={estilos.tituloGrupo}>
                <Icone nome={iconeDoBloco(g.bloco.icone)} tamanho={18} cor={corDoBloco(g.bloco.cor, esquema)} />
                <Texto variante="pequeno" peso="600" style={{ letterSpacing: 0.4 }}>
                  {g.bloco.nome.toLocaleUpperCase('pt-BR')}
                </Texto>
              </View>
              {g.itens.map(({ sub, feito }) => (
                <Animated.View key={sub.id} layout={LinearTransition} entering={FadeIn} exiting={FadeOut}>
                  <Pressable
                    onPress={() => alternar(sub, feito)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: feito }}
                    accessibilityLabel={sub.texto}
                    style={({ pressed }) => [estilos.linha, { opacity: pressed ? 0.6 : 1 }]}>
                    <Icone
                      nome={feito ? 'checkmark.circle.fill' : 'circle'}
                      tamanho={24}
                      cor={feito ? c.acoes.direita : c.textoFraco}
                    />
                    <Texto
                      style={[{ flex: 1 }, feito && { textDecorationLine: 'line-through', color: c.textoFraco }]}>
                      {sub.texto}
                    </Texto>
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          ))}
          {fila.length > 0 ? (
            <View style={{ paddingHorizontal: espaco.l, marginTop: espaco.xl }}>
              <Botao titulo={`Continuar cards (${fila.length})`} icone="play.fill" onPress={() => router.push('/cards')} />
            </View>
          ) : null}
          <Texto variante="legenda" fraco style={{ paddingHorizontal: espaco.l, marginTop: espaco.l }}>
            Toque no círculo para marcar como feito. Tocar de novo desfaz.
          </Texto>
        </>
      )}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  grupo: { marginHorizontal: espaco.l, marginTop: espaco.l, borderRadius: raio.l, borderCurve: 'continuous', paddingVertical: espaco.s },
  tituloGrupo: { flexDirection: 'row', alignItems: 'center', gap: espaco.s, paddingHorizontal: espaco.l, paddingTop: espaco.s, paddingBottom: espaco.xs },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.m,
    paddingVertical: 12,
    paddingHorizontal: espaco.l,
  },
});
