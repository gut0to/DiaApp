import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Alert, Pressable, StyleSheet, Switch, TextInput, useColorScheme, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAutoRolagem } from '@/components/autoRolagem';
import { escolherOpcao, pedirTexto, type Opcao } from '@/components/dialogos';
import { DiasSemana } from '@/components/Seletores';
import { LinhaDeslizavel } from '@/components/LinhaDeslizavel';
import { ListaArrastavel } from '@/components/ListaArrastavel';
import { useTeclado } from '@/components/teclado';
import { Botao, BotaoIcone, Icone, Texto, Vazio } from '@/components/ui';
import type { Bloco, Subtarefa, TipoBloco } from '@/domain/types';
import { importarPresetNoBloco } from '@/presets/importar';
import { useApp } from '@/state/appStore';
import { useBloco, useBlocoPuladoHoje, useSubtarefasDoBloco } from '@/state/selecoes';
import { espaco, fonte, raio, sombraCard, useCores } from '@/theme';
import { corDoBloco, iconeDoBloco } from '@/theme/icones';
import { plural, rotuloData } from '@/util/formato';

const ALTURA_LINHA = 60;

const NOME_DO_TIPO: Record<TipoBloco, string> = {
  tarefa: 'Bloco de tarefas',
  aprendizado: 'Bloco de palavras (aprendizado)',
  frase: 'Bloco de frases',
};

export default function EditarBlocoTela() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bloco = useBloco(id);
  const subtarefas = useSubtarefasDoBloco(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useCores();
  const esquema = useColorScheme() === 'dark' ? 'dark' : 'light';
  const hoje = useApp((s) => s.estado.dia);
  const puladoHoje = useBlocoPuladoHoje(id);
  const [texto, setTexto] = useState('');
  const [escolherDias, setEscolherDias] = useState(false);
  const { rolagem, propsScroll } = useAutoRolagem();
  const { espacador, garantirVisivel } = useTeclado({
    rolarPara: (y) => rolagem.ref.current?.scrollTo({ y, animated: true }),
    offset: () => rolagem.offset.get(),
  });
  const campo = useRef<ComponentRef<typeof TextInput>>(null);

  if (!bloco) {
    return (
      <View style={{ flex: 1, backgroundColor: c.fundo }}>
        <Stack.Screen options={{ title: '' }} />
        <Vazio titulo="Bloco não encontrado" />
      </View>
    );
  }

  const aprendizado = bloco.tipo === 'aprendizado';
  const frase = bloco.tipo === 'frase';
  const mostrarDias = escolherDias || bloco.diasSemana.length > 0;

  function alternarDias(ligar: boolean) {
    if (!bloco) return;
    setEscolherDias(ligar);
    // Desligado = todo dia.
    if (!ligar && bloco.diasSemana.length > 0) void useApp.getState().salvarBloco({ ...bloco, diasSemana: [] });
  }
  const ativas = subtarefas.filter((s) => s.concluidaEm === null);
  const concluidas = subtarefas.length - ativas.length;

  async function adicionar() {
    const t = texto.trim();
    if (!t || !bloco) return;
    setTexto('');
    await useApp.getState().criarSubtarefa(bloco.id, { texto: t });
    campo.current?.focus();
  }

  async function mais(b: Bloco) {
    const opcoes: Opcao[] = [
      { rotulo: 'Renomear' },
      { rotulo: 'Mudar tipo do bloco' },
      ...(b.tipo === 'aprendizado' ? [{ rotulo: 'Importar preset de palavras' }] : []),
      // Frases nunca viram card: não há o que pular.
      ...(b.tipo === 'frase' ? [] : [{ rotulo: puladoHoje ? 'Voltar pra hoje' : 'Pular bloco hoje' }]),
      { rotulo: 'Apagar bloco', destrutiva: true },
    ];
    const iApagar = opcoes.length - 1;
    const iPular = b.tipo === 'frase' ? -1 : opcoes.length - 2;
    const i = await escolherOpcao(opcoes);
    if (i === null) return;
    if (i === iPular) {
      void useApp.getState().pularBlocoHoje(b.id, !puladoHoje);
    } else if (i === 0) {
      const nome = await pedirTexto('Renomear bloco', undefined, b.nome);
      if (nome) void useApp.getState().salvarBloco({ ...b, nome });
    } else if (i === 1) {
      const tipos = (Object.keys(NOME_DO_TIPO) as TipoBloco[]).filter((t) => t !== b.tipo);
      const j = await escolherOpcao(tipos.map((t) => ({ rotulo: NOME_DO_TIPO[t] })), 'Transformar em');
      if (j !== null) void useApp.getState().salvarBloco({ ...b, tipo: tipos[j] });
    } else if (i === iApagar) {
      Alert.alert(
        `Apagar “${b.nome}”?`,
        subtarefas.length > 0
          ? `${plural(subtarefas.length, 'subtarefa vai', 'subtarefas vão')} junto. O histórico continua.`
          : undefined,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Apagar',
            style: 'destructive',
            onPress: async () => {
              await useApp.getState().apagarBloco(b.id);
              router.back();
            },
          },
        ],
      );
    } else if (b.tipo === 'aprendizado' && i === 2) {
      void importarPresetNoBloco(b.id);
    }
  }

  function apagar(s: Subtarefa) {
    void useApp.getState().apagarSubtarefa(s.id);
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: bloco.nome,
          headerRight: () => <BotaoIcone icone="ellipsis.circle" rotulo="Mais opções" onPress={() => void mais(bloco)} />,
        }}
      />
      <Animated.ScrollView
        {...propsScroll}
        onContentSizeChange={(w, h) => {
          propsScroll.onContentSizeChange(w, h);
          garantirVisivel();
        }}
        style={{ flex: 1, backgroundColor: c.fundo }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: espaco.l, paddingTop: espaco.s, gap: espaco.s }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mudar ícone e cor"
            onPress={() => router.push({ pathname: '/aparencia/[id]', params: { id: bloco.id } })}
            style={({ pressed }) => [estilos.aparencia, { backgroundColor: c.superficie, opacity: pressed ? 0.7 : 1, ...sombraCard(c) }]}>
            <Icone nome={iconeDoBloco(bloco.icone)} tamanho={28} cor={corDoBloco(bloco.cor, esquema)} />
            <View style={{ flex: 1 }}>
              <Texto peso="600" numberOfLines={1}>
                {bloco.nome.toLocaleUpperCase('pt-BR')}
              </Texto>
              <Texto variante="legenda" suave>
                Tocar para mudar ícone e cor
              </Texto>
            </View>
            <Icone nome="chevron.right" tamanho={14} cor={c.textoFraco} />
          </Pressable>
          {puladoHoje ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bloco pulado hoje. Tocar para voltar pra hoje"
              onPress={() => void useApp.getState().pularBlocoHoje(bloco.id, false)}
              style={({ pressed }) => [estilos.pulado, { backgroundColor: c.superficieAlta, opacity: pressed ? 0.7 : 1 }]}>
              <Icone nome="calendar.badge.clock" tamanho={16} cor={c.textoSuave} />
              <Texto variante="pequeno" suave style={{ flex: 1 }}>
                Pulado hoje, volta amanhã
              </Texto>
              <Texto variante="pequeno" peso="600">
                Voltar pra hoje
              </Texto>
            </Pressable>
          ) : null}
          {frase ? null : (
            <View style={[estilos.chave, { backgroundColor: c.superficie, ...sombraCard(c) }]}>
              <View style={estilos.chaveLinha}>
                <View style={{ flex: 1 }}>
                  <Texto peso="600">Escolher dias</Texto>
                  <Texto variante="legenda" suave>
                    {mostrarDias ? 'Só aparece nos dias marcados' : 'Desligado, aparece todo dia'}
                  </Texto>
                </View>
                <Switch value={mostrarDias} onValueChange={alternarDias} trackColor={{ true: c.acoes.direita }} />
              </View>
              {mostrarDias ? (
                <DiasSemana valor={bloco.diasSemana} onChange={(dias) => void useApp.getState().salvarBloco({ ...bloco, diasSemana: dias })} />
              ) : null}
            </View>
          )}
        </View>

        <View style={[estilos.cartao, { backgroundColor: c.superficie, ...sombraCard(c) }]}>
          <View style={estilos.cartaoDentro}>
          {ativas.length === 0 ? (
            <Texto suave style={{ paddingHorizontal: espaco.l, paddingVertical: espaco.m }}>
              {aprendizado
                ? 'Adicione palavras abaixo ou importe o preset pronto.'
                : frase
                  ? 'Frases curtas que te animam. Uma aparece por dia no topo do Dinâmico.'
                  : 'Adicione as subtarefas na ordem em que quer fazer. Arraste ≡ para mudar a prioridade.'}
            </Texto>
          ) : (
            <ListaArrastavel
              itens={ativas}
              alturaItem={ALTURA_LINHA}
              onMover={(sid, destino) => void useApp.getState().moverSubtarefa(bloco.id, sid, destino)}
              rolagem={rolagem}
              renderItem={(s, alca) => (
                <LinhaDeslizavel onApagar={() => apagar(s)}>
                  <View style={[estilos.linha, { borderBottomColor: c.borda }]}>
                    <Pressable
                      style={({ pressed }) => [estilos.conteudo, { opacity: pressed ? 0.6 : 1 }]}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${s.texto}`}
                      onPress={() => router.push({ pathname: '/subtarefa/[id]', params: { id: s.id } })}>
                      <View style={{ flex: 1 }}>
                        <Texto numberOfLines={1}>{s.texto}</Texto>
                        {aprendizado && s.significado ? (
                          <Texto variante="legenda" suave numberOfLines={1}>
                            {s.significado}
                          </Texto>
                        ) : null}
                      </View>
                      {!aprendizado && s.dataMarcada ? (
                        <View style={[estilos.etiqueta, { backgroundColor: c.superficieAlta }]}>
                          <Icone nome="calendar" tamanho={12} cor={c.textoSuave} />
                          <Texto variante="legenda" suave>
                            {rotuloData(s.dataMarcada, hoje)}
                          </Texto>
                        </View>
                      ) : null}
                      {aprendizado && s.proximaRevisao ? (
                        <Texto variante="legenda" fraco>
                          {s.proximaRevisao <= hoje ? 'revisar hoje' : `volta ${rotuloData(s.proximaRevisao, hoje)}`}
                        </Texto>
                      ) : null}
                    </Pressable>
                    {bloco.tipo === 'tarefa' ? (
                      <BotaoIcone
                        icone={s.rotina ? 'repeat.circle.fill' : 'repeat.circle'}
                        rotulo={s.rotina ? 'Rotina: sim. Tocar para tornar pontual' : 'Rotina: não. Tocar para tornar rotina'}
                        cor={s.rotina ? c.texto : c.textoFraco}
                        onPress={() => void useApp.getState().salvarSubtarefa({ ...s, rotina: !s.rotina, dataMarcada: !s.rotina ? null : s.dataMarcada })}
                      />
                    ) : null}
                    {alca}
                  </View>
                </LinhaDeslizavel>
              )}
            />
          )}

          <View style={[estilos.adicionar, { borderBottomColor: c.borda }]}>
            <Icone nome="plus" tamanho={16} cor={c.textoFraco} />
            <TextInput
              ref={campo}
              value={texto}
              onChangeText={setTexto}
              placeholder={aprendizado ? 'Adicionar palavra…' : frase ? 'Adicionar frase…' : 'Adicionar subtarefa…'}
              placeholderTextColor={c.textoFraco}
              style={[estilos.campo, { color: c.texto }]}
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={() => void adicionar()}
              autoCapitalize={aprendizado ? 'none' : 'sentences'}
              onFocus={garantirVisivel}
            />
          </View>
          </View>
          {concluidas > 0 ? (
            <Texto variante="legenda" fraco style={{ paddingHorizontal: espaco.l, paddingBottom: espaco.m }}>
              {plural(concluidas, 'pontual concluída', 'pontuais concluídas')} (no histórico)
            </Texto>
          ) : null}
        </View>

        {aprendizado ? (
          <View style={{ paddingHorizontal: espaco.l, marginTop: espaco.xl }}>
            <Botao titulo="Importar preset de palavras" icone="square.and.arrow.down" onPress={() => void importarPresetNoBloco(bloco.id)} />
          </View>
        ) : frase ? null : (
          <View style={[estilos.legenda, { paddingHorizontal: espaco.l }]}>
            <Icone nome="repeat.circle.fill" tamanho={14} cor={c.textoFraco} />
            <Texto variante="legenda" fraco style={{ flex: 1 }}>
              Rotina volta todo dia. Sem rotina, sai depois de resolvida. Toque numa subtarefa para marcar uma data.
            </Texto>
          </View>
        )}
        {espacador}
      </Animated.ScrollView>
    </>
  );
}

const estilos = StyleSheet.create({
  aparencia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.m,
    padding: espaco.l,
    borderRadius: raio.l,
    borderCurve: 'continuous',
  },
  cartao: { marginHorizontal: espaco.l, marginTop: espaco.xl, borderRadius: raio.l, borderCurve: 'continuous' },
  cartaoDentro: { borderRadius: raio.l, borderCurve: 'continuous', overflow: 'hidden', paddingTop: espaco.xs },
  linha: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginLeft: espaco.l,
  },
  conteudo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: espaco.s, height: '100%' },
  etiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: raio.s,
  },
  adicionar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.m,
    marginLeft: espaco.l,
    paddingRight: espaco.l,
    height: ALTURA_LINHA,
  },
  campo: { flex: 1, fontSize: fonte.corpo, height: '100%' },
  pulado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.s,
    paddingHorizontal: espaco.m,
    paddingVertical: espaco.s,
    borderRadius: raio.m,
  },
  chave: { marginTop: espaco.m, padding: espaco.m, borderRadius: raio.l, borderCurve: 'continuous', gap: espaco.m },
  chaveLinha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m },
  legenda: { flexDirection: 'row', gap: espaco.s, marginTop: espaco.xl, alignItems: 'flex-start' },
});
