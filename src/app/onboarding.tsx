import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SeletorHorario } from '@/components/Seletores';
import { Botao, Icone, Texto, type NomeIcone } from '@/components/ui';
import { rotuloDoGesto } from '@/domain/acoes';
import type { Gesto } from '@/domain/types';
import { pedirPermissao, sincronizarNotificacoes } from '@/notifications';
import { useApp } from '@/state/appStore';
import { agora } from '@/state/relogio';
import { espaco, raio, sombraCard, useCores } from '@/theme';

const GESTOS: { gesto: Gesto; icone: NomeIcone; rotulo: string; explicacao: string }[] = [
  { gesto: 'cima', icone: 'arrow.up', rotulo: rotuloDoGesto('cima', 'tarefa'), explicacao: 'tem que sair hoje' },
  { gesto: 'direita', icone: 'arrow.right', rotulo: rotuloDoGesto('direita', 'tarefa'), explicacao: 'resolvido' },
  { gesto: 'esquerda', icone: 'arrow.left', rotulo: rotuloDoGesto('esquerda', 'tarefa'), explicacao: 'volta em 2 horas' },
  { gesto: 'baixo', icone: 'arrow.down', rotulo: 'Editar', explicacao: 'nome ou bloco' },
];

export default function OnboardingTela() {
  const c = useCores();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [passo, setPasso] = useState(0);
  const [horario, setHorario] = useState(useApp.getState().config.horarioAcordar);
  const [exemplo, setExemplo] = useState(false);
  const concluindo = useRef(false);

  async function concluir(pedir: boolean) {
    // Trava contra toque duplo (criaria dois blocos Rotina).
    if (concluindo.current) return;
    concluindo.current = true;
    try {
      if (pedir) await pedirPermissao();
      if (exemplo) await useApp.getState().criarBloco('Rotina', 'tarefa');
      await useApp.getState().salvarConfig({ horarioAcordar: horario, onboardingConcluido: true });
      const s = useApp.getState();
      await sincronizarNotificacoes(s.estado, s.subtarefas, s.config, agora());
      router.replace('/');
    } catch (e) {
      concluindo.current = false;
      throw e;
    }
  }

  return (
    <View style={[estilos.tela, { backgroundColor: c.fundo, paddingTop: insets.top + espaco.xl, paddingBottom: insets.bottom + espaco.l }]}>
      <View style={estilos.pontos}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[estilos.ponto, { backgroundColor: i === passo ? c.texto : c.borda }]} />
        ))}
      </View>

      <Animated.View key={passo} entering={FadeInRight.duration(260)} style={{ flex: 1 }}>
        {passo === 0 ? (
          <View style={{ flex: 1 }}>
            <Texto variante="titulo" style={{ fontSize: 40, lineHeight: 46 }}>
              Desenrola
            </Texto>
            <Texto suave style={{ marginTop: espaco.s, fontSize: 19, lineHeight: 26 }}>
              Uma coisa de cada vez. Suas tarefas do dia aparecem em cards, e você decide cada uma com um gesto.
            </Texto>
            <View style={estilos.gestos}>
              {GESTOS.map(({ gesto, icone, rotulo, explicacao }) => (
                <View key={gesto} style={[estilos.gesto, { backgroundColor: c.superficie, ...sombraCard(c) }]}>
                  <Icone nome={icone} tamanho={22} cor={gesto === 'baixo' ? c.texto : c.acoes[gesto]} />
                  <Texto peso="600" style={{ color: gesto === 'baixo' ? c.texto : c.acoes[gesto], marginTop: espaco.s }}>
                    {rotulo}
                  </Texto>
                  <Texto variante="legenda" suave>
                    {explicacao}
                  </Texto>
                </View>
              ))}
            </View>
            <Texto variante="pequeno" suave style={{ marginTop: espaco.l, lineHeight: 21 }}>
              “Não hoje” (volta amanhã) fica num botão embaixo do card.
            </Texto>
          </View>
        ) : passo === 1 ? (
          <View style={{ flex: 1 }}>
            <Texto variante="titulo">Que horas você acorda?</Texto>
            <Texto suave style={{ marginTop: espaco.s, lineHeight: 23 }}>
              Nesse horário o app avisa que os cards do dia estão prontos. Dá pra mudar depois.
            </Texto>
            <View style={{ marginTop: espaco.xxl }}>
              <SeletorHorario valor={horario} onChange={setHorario} />
            </View>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <Texto variante="titulo">Avisos na hora certa</Texto>
            <Texto suave style={{ marginTop: espaco.s, lineHeight: 23 }}>
              O app usa notificações só para três coisas: bom dia no seu horário, quando um item adiado volta e, no fim
              da tarde, se ainda sobrou algo no Dinâmico. Sem permissão, tudo funciona igual, só sem avisos.
            </Texto>
            <View style={[estilos.exemplo, { backgroundColor: c.superficie, ...sombraCard(c) }]}>
              <View style={{ flex: 1 }}>
                <Texto peso="600">Criar um bloco “Rotina”</Texto>
                <Texto variante="legenda" suave>
                  Vazio, só para começar. Você pode apagar depois.
                </Texto>
              </View>
              <Switch value={exemplo} onValueChange={setExemplo} trackColor={{ true: c.acoes.direita }} />
            </View>
          </View>
        )}
      </Animated.View>

      <View style={{ gap: espaco.s }}>
        {passo < 2 ? (
          <Botao titulo="Continuar" variante="primario" onPress={() => setPasso(passo + 1)} />
        ) : (
          <>
            <Botao titulo="Permitir notificações" icone="bell" variante="primario" onPress={() => void concluir(true)} />
            <Botao titulo="Agora não" variante="fantasma" onPress={() => void concluir(false)} />
          </>
        )}
        {passo > 0 && passo < 2 ? <Botao titulo="Voltar" variante="fantasma" onPress={() => setPasso(passo - 1)} /> : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, paddingHorizontal: espaco.xl },
  pontos: { flexDirection: 'row', gap: 8, marginBottom: espaco.xxl },
  ponto: { width: 8, height: 8, borderRadius: 4 },
  gestos: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m, marginTop: espaco.xxl },
  gesto: {
    width: '47%',
    padding: espaco.l,
    borderRadius: raio.l,
    borderCurve: 'continuous',
  },
  exemplo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.m,
    padding: espaco.l,
    borderRadius: raio.m,
    borderCurve: 'continuous',
    marginTop: espaco.xxl,
  },
});
