import { useRouter } from 'expo-router';
import { ActionSheetIOS, Alert, Pressable, StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LinhaDeslizavel } from '@/components/LinhaDeslizavel';
import { ListaArrastavel } from '@/components/ListaArrastavel';
import { Botao, BotaoIcone, Cabecalho, Icone, Texto, Vazio } from '@/components/ui';
import type { Bloco, TipoBloco } from '@/domain/types';
import { useApp } from '@/state/appStore';
import { useAgora } from '@/state/relogio';
import { useFila, useProximosAdiados } from '@/state/selecoes';
import { espaco, raio, useCores } from '@/theme';
import { diaLongo, hora, plural, rotuloDias } from '@/util/formato';

const ALTURA_LINHA = 68;

export default function BlocosTela() {
  const c = useCores();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const agora = useAgora();
  const blocos = useApp((s) => s.blocos);
  const subtarefas = useApp((s) => s.subtarefas);
  const estado = useApp((s) => s.estado);
  const jaComecou = useApp((s) => s.eventosDoDia.length > 0);
  const fila = useFila(agora);
  const proximos = useProximosAdiados(agora);

  const contagem = (blocoId: string) =>
    subtarefas.filter((s) => s.blocoId === blocoId && s.concluidaEm === null).length;

  function novoBloco() {
    const criar = (tipo: TipoBloco) => {
      Alert.prompt(
        tipo === 'tarefa' ? 'Novo bloco' : 'Novo bloco de palavras',
        tipo === 'tarefa' ? 'Ex.: Rotina, um projeto, uma pessoa.' : 'Ex.: Palavras em português.',
        async (nome) => {
          if (!nome?.trim()) return;
          const bloco = await useApp.getState().criarBloco(nome, tipo);
          router.push({ pathname: '/bloco/[id]', params: { id: bloco.id } });
        },
        'plain-text',
        '',
        'default',
      );
    };
    ActionSheetIOS.showActionSheetWithOptions(
      { options: ['Bloco de tarefas', 'Bloco de palavras (aprendizado)', 'Cancelar'], cancelButtonIndex: 2 },
      (i) => {
        if (i === 0) criar('tarefa');
        else if (i === 1) criar('aprendizado');
      },
    );
  }

  function confirmarApagar(bloco: Bloco) {
    const n = subtarefas.filter((s) => s.blocoId === bloco.id).length;
    Alert.alert(
      `Apagar “${bloco.nome}”?`,
      n > 0 ? `${plural(n, 'subtarefa vai', 'subtarefas vão')} junto. O histórico continua.` : undefined,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Apagar', style: 'destructive', onPress: () => void useApp.getState().apagarBloco(bloco.id) },
      ],
    );
  }

  const tituloInicio =
    fila.length === 0 ? 'Nada na fila agora' : `${jaComecou ? 'Continuar' : 'Começar'} · ${plural(fila.length, 'card', 'cards')}`;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.fundo }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 100 }}>
      <Cabecalho
        titulo="Blocos"
        sub={estado.dia ? diaLongo(estado.dia) : undefined}
        direita={
          <BotaoIcone icone="gearshape" rotulo="Configurações" onPress={() => router.push('/config')} />
        }
      />

      <View style={{ paddingHorizontal: espaco.l }}>
        <Botao
          titulo={tituloInicio}
          icone={fila.length > 0 ? 'play.fill' : undefined}
          variante="primario"
          disabled={fila.length === 0}
          onPress={() => router.push('/cards')}
          style={{ paddingVertical: 18 }}
        />
        {fila.length === 0 && proximos.length > 0 ? (
          <Texto variante="pequeno" suave style={{ textAlign: 'center', marginTop: espaco.s }}>
            {plural(proximos.length, 'item volta', 'itens voltam')} às {hora(proximos[0])}
          </Texto>
        ) : null}
      </View>

      {blocos.length === 0 ? (
        <Vazio titulo="Crie seu primeiro bloco" texto="Ex.: Rotina, um projeto, uma pessoa. Depois é só adicionar as subtarefas na ordem em que quer fazer." />
      ) : (
        <View style={{ marginTop: espaco.xl }}>
          <ListaArrastavel
            itens={blocos}
            alturaItem={ALTURA_LINHA}
            onMover={(id, destino) => void useApp.getState().moverBloco(id, destino)}
            renderItem={(bloco, alca) => (
              <LinhaDeslizavel onApagar={() => confirmarApagar(bloco)}>
                <View style={[estilos.linha, { borderBottomColor: c.borda }]}>
                  <Pressable
                    style={({ pressed }) => [estilos.conteudo, { opacity: pressed ? 0.6 : 1 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir ${bloco.nome}`}
                    onPress={() => router.push({ pathname: '/bloco/[id]', params: { id: bloco.id } })}>
                    {bloco.tipo === 'aprendizado' ? (
                      <View style={[estilos.marcador, { backgroundColor: c.superficieAlta }]}>
                        <Icone nome="book.closed" tamanho={14} cor={c.textoSuave} />
                      </View>
                    ) : null}
                    <View style={{ flex: 1 }}>
                      <Texto variante="corpo" peso="600" numberOfLines={1}>
                        {bloco.nome}
                      </Texto>
                      <Texto variante="legenda" suave numberOfLines={1}>
                        {plural(contagem(bloco.id), bloco.tipo === 'aprendizado' ? 'palavra' : 'subtarefa', bloco.tipo === 'aprendizado' ? 'palavras' : 'subtarefas')}
                        {' · '}
                        {rotuloDias(bloco.diasSemana)}
                      </Texto>
                    </View>
                  </Pressable>
                  {alca}
                </View>
              </LinhaDeslizavel>
            )}
          />
        </View>
      )}

      <View style={{ paddingHorizontal: espaco.l, marginTop: espaco.l }}>
        <Botao titulo="Novo bloco" icone="plus" variante="fantasma" onPress={novoBloco} style={{ alignSelf: 'flex-start' }} />
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  linha: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginLeft: espaco.l,
  },
  conteudo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: espaco.m, height: '100%' },
  marcador: {
    width: 28,
    height: 28,
    borderRadius: raio.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
