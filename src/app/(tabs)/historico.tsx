import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cabecalho, Icone, Texto, Vazio, type NomeIcone } from '@/components/ui';
import { agruparPorDia, type DiaDoHistorico } from '@/domain/historico';
import type { AcaoHistorico } from '@/domain/types';
import { useApp } from '@/state/appStore';
import { espaco, raio, sombraCard, useCores, type Cores } from '@/theme';
import { diaLongo, hora } from '@/util/formato';

const ACAO: Record<AcaoHistorico, { rotulo: string; icone: NomeIcone; cor: (c: Cores) => string }> = {
  feito: { rotulo: 'feito', icone: 'checkmark', cor: (c) => c.acoes.direita },
  hoje: { rotulo: 'pro Dinâmico', icone: 'arrow.up', cor: (c) => c.acoes.cima },
  adiado: { rotulo: 'adiado', icone: 'clock', cor: (c) => c.acoes.esquerda },
  naoHoje: { rotulo: 'não hoje', icone: 'arrow.down', cor: (c) => c.acoes.baixo },
  facil: { rotulo: 'fácil', icone: 'hand.thumbsup', cor: (c) => c.acoes.direita },
  medio: { rotulo: 'médio', icone: 'equal.circle', cor: (c) => c.acoes.cima },
  dificil: { rotulo: 'difícil', icone: 'exclamationmark.circle', cor: (c) => c.acoes.esquerda },
  visto: { rotulo: 'vi hoje', icone: 'book', cor: (c) => c.acoes.direita },
  aprendida: { rotulo: 'já aprendi', icone: 'graduationcap', cor: (c) => c.acoes.cima },
};

export default function HistoricoTela() {
  const c = useCores();
  const insets = useSafeAreaInsets();
  const hoje = useApp((s) => s.estado.dia);
  const eventosDoDia = useApp((s) => s.eventosDoDia);
  const [dias, setDias] = useState<DiaDoHistorico[] | null>(null);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      void (async () => {
        const eventos = await useApp.getState().listarHistorico();
        if (ativo) setDias(agruparPorDia(eventos));
      })();
      return () => {
        ativo = false;
      };
      // Recarrega quando o dia ganha eventos novos.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [eventosDoDia.length]),
  );

  function alternar(dia: string) {
    const novo = new Set(abertos);
    if (novo.has(dia)) novo.delete(dia);
    else novo.add(dia);
    setAbertos(novo);
  }

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.fundo }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 100 }}
      data={dias ?? []}
      keyExtractor={(d) => d.dia}
      ListHeaderComponent={<Cabecalho titulo="Histórico" />}
      ListEmptyComponent={
        dias ? <Vazio titulo="Ainda sem histórico" texto="O que você decidir nos cards aparece aqui, dia a dia." /> : undefined
      }
      renderItem={({ item }) => {
        const aberto = abertos.has(item.dia) || (item.dia === hoje && abertos.size === 0);
        const k = item.contagem;
        return (
          <View style={[estilos.dia, { backgroundColor: c.superficie, ...sombraCard(c) }]}>
            <Pressable
              onPress={() => alternar(item.dia)}
              accessibilityRole="button"
              accessibilityState={{ expanded: aberto }}
              style={({ pressed }) => [estilos.cabecalhoDia, { opacity: pressed ? 0.6 : 1 }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Texto peso="600">{item.dia === hoje ? `Hoje · ${diaLongo(item.dia)}` : diaLongo(item.dia)}</Texto>
                <View style={estilos.contagem}>
                  <Numero icone="checkmark" valor={k.feitos} cor={c.acoes.direita} rotulo="feitos" />
                  <Numero icone="clock" valor={k.adiados} cor={c.acoes.esquerda} rotulo="adiados" />
                  <Numero icone="arrow.down" valor={k.naoHoje} cor={c.acoes.baixo} rotulo="não hoje" />
                  <Numero icone="book" valor={k.palavras} cor={c.textoSuave} rotulo="palavras" />
                </View>
              </View>
              <Icone nome={aberto ? 'chevron.up' : 'chevron.down'} tamanho={14} cor={c.textoFraco} />
            </Pressable>
            {aberto
              ? item.eventos.map((e) => {
                  const a = ACAO[e.acao];
                  return (
                    <View key={e.id} style={estilos.evento}>
                      <Texto variante="legenda" fraco style={{ width: 42, fontVariant: ['tabular-nums'] }}>
                        {hora(e.em)}
                      </Texto>
                      <Icone nome={a.icone} tamanho={13} cor={a.cor(c)} />
                      <View style={{ flex: 1 }}>
                        <Texto variante="pequeno" numberOfLines={2}>
                          {e.textoSnapshot}
                        </Texto>
                        <Texto variante="legenda" suave>
                          {e.blocoNomeSnapshot} · {a.rotulo}
                        </Texto>
                      </View>
                    </View>
                  );
                })
              : null}
          </View>
        );
      }}
    />
  );
}

function Numero({ icone, valor, cor, rotulo }: { icone: NomeIcone; valor: number; cor: string; rotulo: string }) {
  return (
    <View style={estilos.numero} accessible accessibilityLabel={`${valor} ${rotulo}`}>
      <Icone nome={icone} tamanho={12} cor={cor} />
      <Texto variante="legenda" suave style={{ fontVariant: ['tabular-nums'] }}>
        {valor}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  dia: {
    marginHorizontal: espaco.l,
    marginBottom: espaco.m,
    borderRadius: raio.l,
    borderCurve: 'continuous',
    paddingHorizontal: espaco.l,
    paddingBottom: espaco.s,
  },
  cabecalhoDia: { flexDirection: 'row', alignItems: 'center', paddingVertical: espaco.l },
  contagem: { flexDirection: 'row', gap: espaco.l },
  numero: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  evento: { flexDirection: 'row', alignItems: 'flex-start', gap: espaco.s, paddingVertical: 8 },
});
