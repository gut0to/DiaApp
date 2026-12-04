import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CardConteudo, SwipeCard, type SwipeCardRef } from '@/components/SwipeCard';
import { Botao, Icone, Texto, type NomeIcone } from '@/components/ui';
import { rotuloDoGesto } from '@/domain/acoes';
import type { CardDaFila } from '@/domain/fila';
import type { Gesto } from '@/domain/types';
import { useApp } from '@/state/appStore';
import { useCards } from '@/state/cardsStore';
import { useAgora } from '@/state/relogio';
import { progressoDoBloco, useFila, useProximosAdiados } from '@/state/selecoes';
import { espaco, raio, useCores } from '@/theme';
import { hora, plural } from '@/util/formato';

const BOTOES: { gesto: Gesto; icone: NomeIcone }[] = [
  { gesto: 'esquerda', icone: 'arrow.left' },
  { gesto: 'baixo', icone: 'arrow.down' },
  { gesto: 'cima', icone: 'arrow.up' },
  { gesto: 'direita', icone: 'arrow.right' },
];

export default function CardsTela() {
  const c = useCores();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const agora = useAgora(15_000);
  const fila = useFila(agora);
  const proximos = useProximosAdiados(agora);
  const itens = useApp((s) => s.estado.itens);
  const subtarefas = useApp((s) => s.subtarefas);
  const pilhas = useCards((s) => s.pilhas);
  const pulados = useCards((s) => s.pulados);
  const frente = useCards((s) => s.frente);
  const ocupado = useCards((s) => s.ocupado);
  const cardRef = useRef<SwipeCardRef>(null);

  useEffect(() => {
    useCards.getState().abrir();
    return () => useCards.getState().fechar();
  }, []);

  const disponiveis = fila.filter((card) => !pulados.includes(card.subtarefa.id));
  const atual = (frente ? disponiveis.find((card) => card.subtarefa.id === frente) : undefined) ?? disponiveis[0];
  const progresso = atual ? progressoDoBloco(atual.bloco.id, itens, subtarefas, agora) : null;
  const sair = () => router.back();

  function proximoBloco() {
    if (!atual) return;
    const ids = disponiveis.filter((card) => card.bloco.id === atual.bloco.id).map((card) => card.subtarefa.id);
    useCards.getState().pularBloco(ids);
  }

  function editar() {
    if (!atual) return;
    useCards.getState().trazerParaFrente(atual.subtarefa.id);
    router.push({ pathname: '/subtarefa/[id]', params: { id: atual.subtarefa.id } });
  }

  const temOutroBloco = atual ? disponiveis.some((card) => card.bloco.id !== atual.bloco.id) : false;

  return (
    <View style={[estilos.tela, { backgroundColor: c.fundo, paddingTop: insets.top, paddingBottom: insets.bottom + espaco.s }]}>
      <View style={estilos.topo}>
        <Pressable onPress={sair} hitSlop={12} accessibilityRole="button" accessibilityLabel="Sair dos cards" style={estilos.sair}>
          <Icone nome="xmark" tamanho={16} cor={c.textoSuave} />
          <Texto suave peso="600">
            Sair
          </Texto>
        </Pressable>
        {atual && progresso ? (
          <Texto variante="pequeno" suave numberOfLines={1} style={{ flexShrink: 1 }}>
            {atual.bloco.nome} · {progresso.posicao}/{progresso.total}
          </Texto>
        ) : null}
      </View>

      <View style={estilos.palco}>
        {atual ? (
          <SwipeCard
            key={atual.subtarefa.id}
            ref={cardRef}
            tipo={atual.bloco.tipo}
            desabilitado={ocupado}
            frente={<Frente card={atual} />}
            verso={atual.bloco.tipo === 'aprendizado' ? <Verso card={atual} /> : undefined}
            onDecidir={(g) => void useCards.getState().decidir(atual.subtarefa.id, g)}
            onEditar={editar}
          />
        ) : (
          <Fim
            pulados={fila.length - disponiveis.length}
            proximo={proximos[0]}
            nProximos={proximos.length}
            onRecomecar={() => useCards.getState().recomecar()}
            onHoje={() => {
              router.back();
              router.navigate('/hoje');
            }}
            onSair={sair}
          />
        )}
      </View>

      <View style={estilos.historico}>
        <Botao
          titulo="Desfazer"
          icone="arrow.uturn.backward"
          variante="fantasma"
          compacto
          disabled={pilhas.desfazer.length === 0 || ocupado}
          onPress={() => void useCards.getState().desfazer()}
        />
        {atual ? (
          <Botao titulo="Editar" icone="pencil" variante="fantasma" compacto disabled={ocupado} onPress={editar} />
        ) : null}
        <Botao
          titulo="Refazer"
          icone="arrow.uturn.forward"
          variante="fantasma"
          compacto
          disabled={pilhas.refazer.length === 0 || ocupado}
          onPress={() => void useCards.getState().refazer()}
        />
      </View>

      {atual ? (
        <>
          <View style={estilos.acoes}>
            {BOTOES.map(({ gesto, icone }) => (
              <Pressable
                key={gesto}
                accessibilityRole="button"
                accessibilityLabel={rotuloDoGesto(gesto, atual.bloco.tipo)}
                disabled={ocupado}
                onPress={() => cardRef.current?.lancar(gesto)}
                style={({ pressed }) => [
                  estilos.acao,
                  { backgroundColor: c.superficie, borderColor: c.borda, opacity: pressed ? 0.6 : 1 },
                ]}>
                <Icone nome={icone} tamanho={18} cor={c.acoes[gesto]} />
                <Texto variante="legenda" peso="600" style={{ color: c.acoes[gesto] }} numberOfLines={1}>
                  {rotuloDoGesto(gesto, atual.bloco.tipo)}
                </Texto>
              </Pressable>
            ))}
          </View>
          <Botao
            titulo="Próximo bloco"
            icone="forward.end"
            variante="fantasma"
            compacto
            disabled={!temOutroBloco}
            onPress={proximoBloco}
            style={{ alignSelf: 'center', marginTop: espaco.xs }}
          />
        </>
      ) : null}
    </View>
  );
}

function rotuloOrigem(card: CardDaFila): string | null {
  if (card.voltouDoAdiamento) return 'voltou do adiamento';
  switch (card.item.origem) {
    case 'rotina':
      return 'rotina';
    case 'sobra':
      return 'sobrou de ontem';
    case 'naoHojeOntem':
      return 'ficou de ontem';
    case 'aprendizado':
      return card.subtarefa.aprendida ? 'palavra · revisão' : 'palavra do dia';
    default:
      return null;
  }
}

function Frente({ card }: { card: CardDaFila }) {
  const c = useCores();
  const origem = rotuloOrigem(card);
  const palavra = card.bloco.tipo === 'aprendizado';
  return (
    <CardConteudo>
      <View style={estilos.frenteTopo}>
        <Texto variante="legenda" suave peso="700" style={{ letterSpacing: 0.6 }} numberOfLines={1}>
          {card.bloco.nome.toUpperCase()}
        </Texto>
        {origem ? (
          <View style={[estilos.chip, { backgroundColor: c.superficieAlta }]}>
            <Texto variante="legenda" suave>
              {origem}
            </Texto>
          </View>
        ) : null}
      </View>
      <Texto
        style={{
          fontSize: palavra ? 38 : card.subtarefa.texto.length > 60 ? 24 : 30,
          fontWeight: palavra ? '700' : '600',
          lineHeight: palavra ? 44 : card.subtarefa.texto.length > 60 ? 31 : 37,
          textAlign: palavra ? 'center' : 'left',
          letterSpacing: -0.3,
        }}>
        {card.subtarefa.texto}
      </Texto>
      {palavra ? (
        <Texto variante="pequeno" fraco style={estilos.dica}>
          toque para ver o significado
        </Texto>
      ) : null}
    </CardConteudo>
  );
}

function Verso({ card }: { card: CardDaFila }) {
  return (
    <CardConteudo>
      <Texto variante="subtitulo" style={{ textAlign: 'center' }}>
        {card.subtarefa.texto}
      </Texto>
      <Texto style={{ textAlign: 'center', marginTop: espaco.l, fontSize: 20, lineHeight: 27 }}>
        {card.subtarefa.significado ?? 'Sem significado cadastrado.'}
      </Texto>
      {card.subtarefa.exemplo ? (
        <Texto suave style={{ textAlign: 'center', marginTop: espaco.l, fontStyle: 'italic', lineHeight: 23 }}>
          “{card.subtarefa.exemplo}”
        </Texto>
      ) : null}
    </CardConteudo>
  );
}

function Fim({
  pulados,
  proximo,
  nProximos,
  onRecomecar,
  onHoje,
  onSair,
}: {
  pulados: number;
  proximo: string | undefined;
  nProximos: number;
  onRecomecar: () => void;
  onHoje: () => void;
  onSair: () => void;
}) {
  return (
    <Animated.View entering={FadeIn.duration(300)} style={estilos.fim}>
      <Texto variante="titulo" style={{ textAlign: 'center' }}>
        {pulados > 0 ? 'Fim desta passagem' : 'Tudo decidido por agora'}
      </Texto>
      {pulados > 0 ? (
        <Texto suave style={{ textAlign: 'center', marginTop: espaco.s }}>
          Você pulou {plural(pulados, 'card', 'cards')}. {pulados === 1 ? 'Ele continua pendente.' : 'Eles continuam pendentes.'}
        </Texto>
      ) : null}
      {proximo ? (
        <Texto suave style={{ textAlign: 'center', marginTop: espaco.s }}>
          {plural(nProximos, 'item volta', 'itens voltam')} às {hora(proximo)}.
        </Texto>
      ) : null}
      <View style={{ gap: espaco.s, marginTop: espaco.xl, alignSelf: 'stretch' }}>
        {pulados > 0 ? <Botao titulo="Ver os pulados" icone="arrow.counterclockwise" onPress={onRecomecar} /> : null}
        <Botao titulo="Ver lista Hoje" icone="sun.max" variante={pulados > 0 ? 'secundario' : 'primario'} onPress={onHoje} />
        <Botao titulo="Sair" variante="fantasma" onPress={onSair} />
      </View>
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, paddingHorizontal: espaco.l },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaco.l,
    height: 44,
  },
  sair: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  palco: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: espaco.m },
  frenteTopo: {
    position: 'absolute',
    top: 24,
    left: 24,
    right: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaco.s,
  },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: raio.s },
  dica: { position: 'absolute', bottom: 24, alignSelf: 'center' },
  historico: { flexDirection: 'row', justifyContent: 'center', gap: espaco.l },
  acoes: { flexDirection: 'row', gap: espaco.s, marginTop: espaco.s },
  acao: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: raio.m,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  fim: { alignItems: 'center', paddingHorizontal: espaco.l, width: '100%' },
});
