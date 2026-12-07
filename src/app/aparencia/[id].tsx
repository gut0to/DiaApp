import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CardBloco } from '@/components/CardBloco';
import { Botao, Icone, Texto, Vazio } from '@/components/ui';
import { useApp } from '@/state/appStore';
import { useBloco } from '@/state/selecoes';
import { espaco, raio, useCores } from '@/theme';
import { CORES_BLOCO, corDoBloco, ICONES_BLOCO, iconeDoBloco, type CorBloco } from '@/theme/icones';

export default function AparenciaTela() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bloco = useBloco(id);
  const contagem = useApp((s) => s.subtarefas.filter((x) => x.blocoId === id && x.concluidaEm === null).length);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useCores();
  const esquema = useColorScheme() === 'dark' ? 'dark' : 'light';

  if (!bloco) {
    return (
      <View style={{ flex: 1, backgroundColor: c.fundo }}>
        <Vazio titulo="Bloco não encontrado" />
      </View>
    );
  }

  const salvar = (p: { icone?: string; cor?: string }) => {
    void Haptics.selectionAsync();
    void useApp.getState().salvarBloco({ ...bloco, ...p });
  };
  const iconeAtual = iconeDoBloco(bloco.icone);
  const corAtual = corDoBloco(bloco.cor, esquema);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Ícone e cor',
          headerRight: () => <Botao titulo="Pronto" variante="fantasma" compacto onPress={() => router.back()} />,
        }}
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: c.fundo }}
        contentContainerStyle={{ padding: espaco.l, paddingBottom: insets.bottom + 40 }}>
        <View style={{ width: 170, height: 170, alignSelf: 'center' }}>
          <CardBloco bloco={bloco} contagem={contagem} onPress={() => undefined} />
        </View>

        <Texto variante="legenda" suave peso="600" style={estilos.rotulo}>
          Cor
        </Texto>
        <View style={estilos.cores}>
          {(Object.keys(CORES_BLOCO) as CorBloco[]).map((chave) => {
            const ativa = chave === bloco.cor;
            return (
              <Pressable
                key={chave}
                accessibilityRole="radio"
                accessibilityState={{ selected: ativa }}
                accessibilityLabel={`Cor ${chave}`}
                onPress={() => salvar({ cor: chave })}
                style={[estilos.cor, { borderColor: ativa ? c.texto : 'transparent' }]}>
                <View style={[estilos.bolinha, { backgroundColor: corDoBloco(chave, esquema) }]} />
              </Pressable>
            );
          })}
        </View>

        <Texto variante="legenda" suave peso="600" style={estilos.rotulo}>
          Ícone
        </Texto>
        <View style={estilos.icones}>
          {ICONES_BLOCO.map((nome) => {
            const ativo = nome === iconeAtual;
            return (
              <Pressable
                key={nome}
                accessibilityRole="radio"
                accessibilityState={{ selected: ativo }}
                accessibilityLabel={`Ícone ${nome}`}
                onPress={() => salvar({ icone: nome })}
                style={[
                  estilos.icone,
                  { backgroundColor: ativo ? c.superficieAlta : c.superficie, borderColor: ativo ? c.texto : c.borda },
                ]}>
                <Icone nome={nome} tamanho={24} cor={ativo ? corAtual : c.textoSuave} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </>
  );
}

const estilos = StyleSheet.create({
  rotulo: { marginTop: espaco.xl, marginBottom: espaco.s },
  cores: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.s },
  cor: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  bolinha: { width: 32, height: 32, borderRadius: 16 },
  icones: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.s },
  icone: {
    width: 52,
    height: 52,
    borderRadius: raio.m,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
