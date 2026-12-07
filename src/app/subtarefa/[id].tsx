import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView as ScrollHorizontal, StyleSheet, Switch, TextInput, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SeletorData } from '@/components/Seletores';
import { useTeclado } from '@/components/teclado';
import { Botao, Texto, Vazio } from '@/components/ui';
import type { Subtarefa } from '@/domain/types';
import { useApp } from '@/state/appStore';
import { useCards } from '@/state/cardsStore';
import { espaco, fonte, raio, useCores } from '@/theme';
import { plural, rotuloData } from '@/util/formato';

export default function EditarSubtarefaTela() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const original = useApp((s) => s.subtarefas.find((x) => x.id === id));
  const blocos = useApp((s) => s.blocos);
  const hoje = useApp((s) => s.estado.dia);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useCores();
  const [form, setForm] = useState<Subtarefa | undefined>(original);
  /** null = ainda não mexeu na chave (vale o padrão). */
  const [marcarData, setMarcarData] = useState<boolean | null>(null);
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsetY = useRef(0);
  const { espacador, garantirVisivel } = useTeclado({
    rolarPara: (y) => rolagem.current?.scrollTo({ y, animated: true }),
    offset: () => offsetY.current,
  });
  const bloco = blocos.find((b) => b.id === form?.blocoId);

  if (!original || !bloco || !form) {
    return (
      <View style={{ flex: 1, backgroundColor: c.fundo }}>
        <Vazio titulo="Subtarefa não encontrada" />
      </View>
    );
  }

  const aprendizado = bloco.tipo === 'aprendizado';
  const frase = bloco.tipo === 'frase';
  // Data escondida por padrão (D33); ligada se já tem data ou se o bloco é de agenda.
  const mostrarData = marcarData ?? (form.dataMarcada !== null || bloco.dataPadrao);
  const mudar = (p: Partial<Subtarefa>) => setForm({ ...form, ...p });
  const valido = form.texto.trim().length > 0;

  async function salvar() {
    if (!form || !bloco || !valido) return;
    await useApp.getState().salvarSubtarefa({
      ...form,
      significado: form.significado?.trim() ? form.significado.trim() : null,
      exemplo: form.exemplo?.trim() ? form.exemplo.trim() : null,
      dataMarcada: bloco.tipo !== 'tarefa' || form.rotina || !mostrarData ? null : form.dataMarcada,
    });
    if (original && form.blocoId !== original.blocoId) useCards.getState().soltarFrente(form.id);
    router.back();
  }

  function apagar() {
    if (!original) return;
    Alert.alert(`Apagar “${original.texto}”?`, 'O histórico continua.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          router.back();
          await useApp.getState().apagarSubtarefa(original.id);
        },
      },
    ]);
  }

  const estiloCampo = [estilos.campo, { backgroundColor: c.superficie, color: c.texto }];

  return (
    <>
      <Stack.Screen
        options={{
          title: aprendizado ? 'Palavra' : frase ? 'Frase' : 'Subtarefa',
          headerLeft: () => <Botao titulo="Cancelar" variante="fantasma" compacto onPress={() => router.back()} />,
          headerRight: () => (
            <Botao titulo="Salvar" variante="fantasma" compacto disabled={!valido} onPress={() => void salvar()} />
          ),
        }}
      />
      <ScrollView
        ref={rolagem}
        onScroll={(e) => {
          offsetY.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        style={{ flex: 1, backgroundColor: c.fundo }}
        contentContainerStyle={{ padding: espaco.l, paddingBottom: insets.bottom + 40, gap: espaco.l }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled">
        <Campo rotulo={aprendizado ? 'Palavra' : frase ? 'Frase' : 'O que fazer'}>
          <TextInput
            value={form.texto}
            onChangeText={(t) => mudar({ texto: t })}
            style={estiloCampo}
            placeholderTextColor={c.textoFraco}
            onFocus={garantirVisivel}
            placeholder={aprendizado ? 'ex.: efêmero' : frase ? 'ex.: Um passo de cada vez.' : 'ex.: Ligar fornecedor'}
            multiline={!aprendizado}
            autoFocus={false}
          />
        </Campo>

        {aprendizado ? (
          <>
            <Campo rotulo="Significado">
              <TextInput
                value={form.significado ?? ''}
                onChangeText={(t) => mudar({ significado: t })}
                style={estiloCampo}
                placeholder="que dura pouco"
                placeholderTextColor={c.textoFraco}
                onFocus={garantirVisivel}
                multiline
              />
            </Campo>
            <Campo rotulo="Exemplo">
              <TextInput
                value={form.exemplo ?? ''}
                onChangeText={(t) => mudar({ exemplo: t })}
                style={estiloCampo}
                placeholder="Foi uma alegria efêmera."
                placeholderTextColor={c.textoFraco}
                onFocus={garantirVisivel}
                multiline
              />
            </Campo>
            <View style={[estilos.switch, { backgroundColor: c.superficie }]}>
              <Texto variante="legenda" suave style={{ flex: 1 }}>
                {form.proximaRevisao
                  ? `Volta ${rotuloData(form.proximaRevisao, hoje)} (intervalo de ${plural(form.intervaloDias, 'dia', 'dias')}).`
                  : 'Palavra nova: entra entre as novas do dia. Depois, Fácil/Médio/Difícil decide quando volta.'}
              </Texto>
              {form.proximaRevisao ? (
                <Botao
                  titulo="Recomeçar"
                  variante="fantasma"
                  compacto
                  onPress={() => mudar({ intervaloDias: 0, proximaRevisao: null, vistaEm: null })}
                />
              ) : null}
            </View>
          </>
        ) : frase ? null : (
          <>
            <LinhaSwitch
              titulo="Rotina"
              descricao={form.rotina ? 'Volta todo dia (nos dias do bloco).' : 'Pontual: sai depois de resolvida.'}
              valor={form.rotina}
              onChange={(v) => mudar({ rotina: v })}
            />
            {!form.rotina ? (
              <LinhaSwitch
                titulo="Marcar data"
                descricao={mostrarData ? 'Só aparece a partir do dia escolhido.' : 'Desligado: aparece todo dia até resolver.'}
                valor={mostrarData}
                onChange={(v) => {
                  setMarcarData(v);
                  if (!v) mudar({ dataMarcada: null });
                }}
              />
            ) : null}
            {!form.rotina && mostrarData ? (
              <View style={{ marginHorizontal: -espaco.l, gap: espaco.s }}>
                <Texto variante="legenda" suave peso="600" style={{ paddingHorizontal: espaco.l }}>
                  APARECER A PARTIR DE
                </Texto>
                <SeletorData valor={form.dataMarcada} hoje={hoje} onChange={(d) => mudar({ dataMarcada: d })} />
              </View>
            ) : null}
          </>
        )}

        {blocos.length > 1 ? (
          <View style={{ marginHorizontal: -espaco.l, gap: espaco.s }}>
            <Texto variante="legenda" suave peso="600" style={{ paddingHorizontal: espaco.l }}>
              BLOCO
            </Texto>
            <ScrollHorizontal
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: espaco.s, paddingHorizontal: espaco.l }}>
              {[...blocos]
                .sort((a, b) => a.ordem - b.ordem)
                .map((b) => {
                  const ativo = b.id === form.blocoId;
                  return (
                    <Pressable
                      key={b.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: ativo }}
                      accessibilityLabel={`Mover para ${b.nome}`}
                      onPress={() => mudar({ blocoId: b.id })}
                      style={[
                        estilos.chip,
                        { backgroundColor: ativo ? c.destaque : c.superficieAlta, borderColor: c.borda },
                      ]}>
                      <Texto variante="pequeno" peso="600" style={{ color: ativo ? c.sobreDestaque : c.texto }}>
                        {b.nome}
                      </Texto>
                    </Pressable>
                  );
                })}
            </ScrollHorizontal>
            {form.blocoId !== original.blocoId ? (
              <Texto variante="legenda" suave style={{ paddingHorizontal: espaco.l }}>
                Vai para o fim de “{bloco.nome}”.
              </Texto>
            ) : null}
          </View>
        ) : null}

        <Botao titulo={aprendizado ? 'Apagar palavra' : frase ? 'Apagar frase' : 'Apagar subtarefa'} variante="perigo" onPress={apagar} style={{ marginTop: espaco.l }} />
        {espacador}
      </ScrollView>
    </>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: espaco.s }}>
      <Texto variante="legenda" suave peso="600">
        {rotulo.toUpperCase()}
      </Texto>
      {children}
    </View>
  );
}

function LinhaSwitch({
  titulo,
  descricao,
  valor,
  onChange,
}: {
  titulo: string;
  descricao: string;
  valor: boolean;
  onChange: (v: boolean) => void;
}) {
  const c = useCores();
  return (
    <View style={[estilos.switch, { backgroundColor: c.superficie }]}>
      <View style={{ flex: 1 }}>
        <Texto peso="600">{titulo}</Texto>
        <Texto variante="legenda" suave>
          {descricao}
        </Texto>
      </View>
      <Switch value={valor} onValueChange={onChange} trackColor={{ true: c.acoes.direita }} />
    </View>
  );
}

const estilos = StyleSheet.create({
  campo: {
    fontSize: fonte.corpo,
    borderRadius: raio.m,
    borderCurve: 'continuous',
    paddingHorizontal: espaco.m,
    paddingVertical: espaco.m,
    minHeight: 48,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: raio.m,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  switch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.m,
    padding: espaco.m,
    borderRadius: raio.m,
    borderCurve: 'continuous',
  },
});
