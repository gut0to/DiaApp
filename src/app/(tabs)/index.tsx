import { useRouter } from 'expo-router';
import { ActionSheetIOS, Alert, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAutoRolagem } from '@/components/autoRolagem';
import { CardBloco, CardGrade } from '@/components/CardBloco';
import { GradeArrastavel } from '@/components/GradeArrastavel';
import { BotaoIcone, Texto } from '@/components/ui';
import type { TipoBloco } from '@/domain/types';
import { useApp } from '@/state/appStore';
import { useAgora } from '@/state/relogio';
import { useFila, useProximosAdiados } from '@/state/selecoes';
import { espaco, sombraCard, useCores } from '@/theme';
import { diaLongo, hora, plural } from '@/util/formato';

const MARGEM = 20;
const ESPACO_GRADE = 16;

export default function BlocosTela() {
  const c = useCores();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const agora = useAgora();
  const blocos = useApp((s) => s.blocos);
  const subtarefas = useApp((s) => s.subtarefas);
  const estado = useApp((s) => s.estado);
  const jaComecou = useApp((s) => s.eventosDoDia.length > 0);
  const fila = useFila(agora);
  const proximos = useProximosAdiados(agora);
  const { rolagem, propsScroll } = useAutoRolagem();

  const lado = (width - MARGEM * 2 - ESPACO_GRADE) / 2;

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

  const subHoje =
    fila.length > 0
      ? `${jaComecou ? 'Continuar' : 'Começar'} · ${plural(fila.length, 'card', 'cards')}`
      : proximos.length > 0
        ? `${plural(proximos.length, 'volta', 'voltam')} às ${hora(proximos[0])}`
        : 'tudo decidido';

  const cardHoje = (
    <CardGrade
      icone={fila.length > 0 ? 'play.circle.fill' : 'sun.max'}
      corIcone={c.acoes.cima}
      titulo="Hoje"
      sub={subHoje}
      rotuloAcessivel={fila.length > 0 ? `Hoje: ${subHoje}` : 'Hoje: abrir a lista Hoje'}
      onPress={() => (fila.length > 0 ? router.push('/cards') : router.navigate('/hoje'))}
    />
  );

  const cardNovo = (
    <CardGrade icone="plus" corIcone={c.textoSuave} titulo="Novo bloco" tracejado onPress={novoBloco} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.fundo }}>
      <Animated.ScrollView
        {...propsScroll}
        contentContainerStyle={{
          paddingTop: insets.top + 64,
          paddingBottom: insets.bottom + 110,
          paddingHorizontal: MARGEM,
        }}>
        <GradeArrastavel
          itens={blocos}
          alturaCelula={lado}
          espaco={ESPACO_GRADE}
          fixosNoInicio={[cardHoje]}
          fim={cardNovo}
          onMover={(id, destino) => void useApp.getState().moverBloco(id, destino)}
          rolagem={rolagem}
          renderItem={(bloco) => (
            <CardBloco
              bloco={bloco}
              contagem={contagem(bloco.id)}
              onPress={() => router.push({ pathname: '/bloco/[id]', params: { id: bloco.id } })}
            />
          )}
        />
        {blocos.length === 0 ? (
          <Texto suave style={{ textAlign: 'center', marginTop: espaco.xl, lineHeight: 23 }}>
            Crie seu primeiro bloco: a Rotina, um projeto, uma pessoa.{'\n'}Segure um card para mudar a ordem.
          </Texto>
        ) : null}
      </Animated.ScrollView>

      <View style={[estilos.topo, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Texto variante="pequeno" suave peso="600" style={{ flex: 1 }} numberOfLines={1}>
          {estado.dia ? diaLongo(estado.dia) : ''}
        </Texto>
        <View style={[estilos.pilula, { backgroundColor: c.superficie, ...sombraCard(c) }]}>
          <BotaoIcone icone="gearshape" rotulo="Configurações" tamanho={22} onPress={() => router.push('/config')} />
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  topo: {
    position: 'absolute',
    left: MARGEM + 4,
    right: MARGEM,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.m,
  },
  pilula: {
    flexDirection: 'row',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 14,
  },
});
