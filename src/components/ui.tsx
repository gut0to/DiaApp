import { SymbolView, type SFSymbol } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { espaco, fonte, raio, sombraCard, useCores } from '@/theme';
import { simboloAndroid } from '@/theme/simbolos';

type VarianteTexto = 'titulo' | 'subtitulo' | 'corpo' | 'pequeno' | 'legenda';

export function Texto({
  variante = 'corpo',
  suave,
  fraco,
  peso,
  style,
  ...rest
}: TextProps & { variante?: VarianteTexto; suave?: boolean; fraco?: boolean; peso?: TextStyle['fontWeight'] }) {
  const c = useCores();
  const base: TextStyle = {
    color: fraco ? c.textoFraco : suave ? c.textoSuave : c.texto,
    fontSize: fonte[variante],
    fontWeight: peso ?? (variante === 'titulo' ? '700' : variante === 'subtitulo' ? '600' : '400'),
    letterSpacing: variante === 'titulo' ? -0.4 : 0,
  };
  return <Text {...rest} style={[base, style]} />;
}

/** Nome do ícone no iOS (SF Symbols); no Android vira o equivalente do Material Symbols. */
export type NomeIcone = SFSymbol;

export function Icone({ nome, tamanho = 20, cor }: { nome: NomeIcone; tamanho?: number; cor?: string }) {
  const c = useCores();
  return (
    <SymbolView
      name={{ ios: nome, android: simboloAndroid(nome) }}
      size={tamanho} tintColor={cor ?? c.texto}
      weight="medium"
    />
  );
}

type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo';

export function Botao({
  titulo,
  icone,
  variante = 'secundario',
  cor,
  compacto,
  style,
  disabled,
  ...rest
}: Omit<PressableProps, 'style'> & {
  titulo: string;
  icone?: NomeIcone;
  variante?: VarianteBotao;
  /** Cor de ação (gestos): pinta texto e ícone. */
  cor?: string;
  compacto?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useCores();
  const fundo =
    variante === 'primario' ? c.destaque : variante === 'secundario' ? c.superficie : 'transparent';
  const corTexto =
    cor ?? (variante === 'primario' ? c.sobreDestaque : variante === 'perigo' ? c.perigo : c.texto);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        estilos.botao,
        compacto && estilos.botaoCompacto,
        { backgroundColor: fundo, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 },
        style,
      ]}>
      {icone ? <Icone nome={icone} tamanho={compacto ? 15 : 17} cor={corTexto} /> : null}
      <Text
        style={{ color: corTexto, fontSize: compacto ? fonte.pequeno : fonte.corpo, fontWeight: '600' }}
        numberOfLines={1}>
        {titulo}
      </Text>
    </Pressable>
  );
}

export function BotaoIcone({
  icone,
  rotulo,
  cor,
  tamanho = 22,
  ...rest
}: Omit<PressableProps, 'style'> & { icone: NomeIcone; rotulo: string; cor?: string; tamanho?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      hitSlop={10}
      {...rest}
      style={({ pressed }) => [estilos.botaoIcone, { opacity: rest.disabled ? 0.3 : pressed ? 0.5 : 1 }]}>
      <Icone nome={icone} tamanho={tamanho} cor={cor} />
    </Pressable>
  );
}

export function Cabecalho({ titulo, sub, direita }: { titulo: string; sub?: string; direita?: ReactNode }) {
  return (
    <View style={estilos.cabecalho}>
      <View style={{ flex: 1 }}>
        {sub ? (
          <Texto variante="legenda" suave peso="600" style={{ marginBottom: 2 }}>
            {sub}
          </Texto>
        ) : null}
        <Texto variante="titulo">{titulo}</Texto>
      </View>
      {direita}
    </View>
  );
}

export function Vazio({ titulo, texto, children }: { titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <View style={estilos.vazio}>
      <Texto variante="subtitulo" style={{ textAlign: 'center' }}>
        {titulo}
      </Texto>
      {texto ? (
        <Texto suave style={{ textAlign: 'center', marginTop: espaco.s, lineHeight: 23 }}>
          {texto}
        </Texto>
      ) : null}
      {children ? <View style={{ marginTop: espaco.xl, gap: espaco.s }}>{children}</View> : null}
    </View>
  );
}

export function Secao({ titulo, children }: { titulo?: string; children: ReactNode }) {
  const c = useCores();
  return (
    <View style={{ marginTop: espaco.xl }}>
      {titulo ? (
        <Texto variante="legenda" suave peso="600" style={{ marginHorizontal: espaco.l, marginBottom: espaco.s }}>
          {titulo}
        </Texto>
      ) : null}
      <View style={[estilos.secaoSombra, { backgroundColor: c.superficie, ...sombraCard(c) }]}>
        <View style={estilos.secao}>{children}</View>
      </View>
    </View>
  );
}

export function LinhaSecao({
  titulo,
  valor,
  onPress,
  direita,
  ultima,
  cor,
}: {
  titulo: string;
  valor?: string;
  onPress?: () => void;
  direita?: ReactNode;
  ultima?: boolean;
  cor?: string;
}) {
  const c = useCores();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        estilos.linhaSecao,
        !ultima && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.borda },
        { opacity: pressed ? 0.6 : 1 },
      ]}>
      <Texto style={{ flex: 1, color: cor ?? c.texto }}>{titulo}</Texto>
      {valor ? <Texto suave>{valor}</Texto> : null}
      {direita}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco.s,
    paddingHorizontal: espaco.l,
    paddingVertical: 14,
    borderRadius: raio.m,
    borderCurve: 'continuous',
  },
  botaoCompacto: { paddingHorizontal: espaco.m, paddingVertical: 9, borderRadius: raio.s },
  botaoIcone: { padding: 6, alignItems: 'center', justifyContent: 'center' },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: espaco.l,
    paddingTop: espaco.s,
    paddingBottom: espaco.m,
    gap: espaco.m,
  },
  vazio: { alignItems: 'center', paddingHorizontal: espaco.xxl, paddingVertical: 48 },
  secaoSombra: { marginHorizontal: espaco.l, borderRadius: raio.l, borderCurve: 'continuous' },
  secao: { borderRadius: raio.l, borderCurve: 'continuous', overflow: 'hidden' },
  linhaSecao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.m,
    minHeight: 50,
    paddingHorizontal: espaco.l,
    paddingVertical: espaco.m,
  },
});
