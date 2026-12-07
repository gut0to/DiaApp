import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';

import type { Bloco } from '@/domain/types';
import { raio, sombraCard, useCores } from '@/theme';
import { corDoBloco, iconeDoBloco } from '@/theme/icones';

import { Icone, Texto, type NomeIcone } from './ui';

/** Card quadrado da grade da Home: ícone colorido, nome em maiúsculas e contagem. */
export function CardGrade({
  icone,
  corIcone,
  titulo,
  sub,
  onPress,
  rotuloAcessivel,
  tracejado,
  extra,
}: {
  icone: NomeIcone;
  corIcone: string;
  titulo: string;
  sub?: string;
  onPress: () => void;
  rotuloAcessivel?: string;
  tracejado?: boolean;
  extra?: ReactNode;
}) {
  const c = useCores();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={rotuloAcessivel ?? titulo}
      style={({ pressed }) => [
        estilos.card,
        tracejado
          ? { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.borda }
          : { backgroundColor: c.superficie, ...sombraCard(c) },
        { opacity: pressed ? 0.75 : 1 },
      ]}>
      <View style={estilos.topo}>
        <Icone nome={icone} tamanho={30} cor={corIcone} />
        {extra}
      </View>
      <View>
        <Texto peso="700" numberOfLines={2} style={{ fontSize: 17, letterSpacing: 0.2, lineHeight: 22 }}>
          {titulo.toLocaleUpperCase('pt-BR')}
        </Texto>
        {sub ? (
          <Texto variante="pequeno" suave numberOfLines={1} style={{ marginTop: 4 }}>
            {sub}
          </Texto>
        ) : null}
      </View>
    </Pressable>
  );
}

export function CardBloco({ bloco, contagem, onPress }: { bloco: Bloco; contagem: number; onPress: () => void }) {
  const esquema = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [um, varios] = { tarefa: ['tarefa', 'tarefas'], aprendizado: ['palavra', 'palavras'], frase: ['frase', 'frases'] }[bloco.tipo];
  const sub = `${contagem} ${contagem === 1 ? um : varios}`;
  return (
    <CardGrade
      icone={iconeDoBloco(bloco.icone)}
      corIcone={corDoBloco(bloco.cor, esquema)}
      titulo={bloco.nome}
      sub={sub}
      onPress={onPress}
      rotuloAcessivel={`Abrir ${bloco.nome}, ${sub}. Segure para arrastar.`}
    />
  );
}

const estilos = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: raio.card,
    borderCurve: 'continuous',
    padding: 24,
    justifyContent: 'space-between',
  },
  topo: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
});
