import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useFraseDoDia } from '@/state/selecoes';
import { espaco, useCores } from '@/theme';

import { Icone, Texto } from './ui';

/** Frase do dia (D34): sem gesto, só para ler. Some se não houver frases. */
export function FraseDoDia({ style }: { style?: StyleProp<ViewStyle> }) {
  const c = useCores();
  const frase = useFraseDoDia();
  if (!frase) return null;
  return (
    <View style={[estilos.linha, style]} accessibilityRole="text" accessibilityLabel={`Frase do dia: ${frase}`}>
      <Icone nome="quote.bubble" tamanho={14} cor={c.textoFraco} />
      <Texto variante="pequeno" suave style={estilos.texto}>
        {frase}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: espaco.s },
  texto: { flex: 1, fontStyle: 'italic', lineHeight: 20 },
});
