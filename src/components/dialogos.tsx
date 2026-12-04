import { useEffect, useState } from 'react';
import { ActionSheetIOS, Alert, Keyboard, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { espaco, fonte, raio, useCores } from '@/theme';

import { Texto } from './ui';

/**
 * Menus e prompts que funcionam nos dois sistemas.
 * iOS: usa os nativos (ActionSheet e Alert.prompt). Android: não tem equivalente nativo,
 * então um <HostDeDialogos /> (montado no layout raiz) desenha uma folha e um prompt próprios.
 */

export interface Opcao {
  rotulo: string;
  destrutiva?: boolean;
}

/** Mostra um menu de opções. Devolve o índice escolhido ou null (cancelou). */
export function escolherOpcao(opcoes: Opcao[], titulo?: string): Promise<number | null> {
  return new Promise((resolve) => {
    if (Platform.OS === 'ios') {
      const rotulos = [...opcoes.map((o) => o.rotulo), 'Cancelar'];
      const destrutivas = opcoes.flatMap((o, i) => (o.destrutiva ? [i] : []));
      ActionSheetIOS.showActionSheetWithOptions(
        { title: titulo, options: rotulos, cancelButtonIndex: opcoes.length, destructiveButtonIndex: destrutivas },
        (i) => resolve(i < opcoes.length ? i : null),
      );
      return;
    }
    abrir({ tipo: 'opcoes', titulo, opcoes, resolver: resolve });
  });
}

/** Pede um texto curto. Devolve o texto (já sem espaços nas pontas) ou null (cancelou/vazio). */
export function pedirTexto(titulo: string, mensagem?: string, valor = ''): Promise<string | null> {
  return new Promise((resolve) => {
    const fim = (t: string | null | undefined) => resolve(t?.trim() ? t.trim() : null);
    if (Platform.OS === 'ios') {
      Alert.prompt(
        titulo,
        mensagem,
        [
          { text: 'Cancelar', style: 'cancel', onPress: () => fim(null) },
          { text: 'OK', isPreferred: true, onPress: (t?: string) => fim(t) },
        ],
        'plain-text',
        valor,
      );
      return;
    }
    abrir({ tipo: 'texto', titulo, mensagem, valor, resolver: fim });
  });
}

type Dialogo =
  | { tipo: 'opcoes'; titulo?: string; opcoes: Opcao[]; resolver: (i: number | null) => void }
  | { tipo: 'texto'; titulo: string; mensagem?: string; valor: string; resolver: (t: string | null) => void };

const useDialogo = create<{ atual: Dialogo | null; seq: number }>()(() => ({ atual: null, seq: 0 }));

function abrir(d: Dialogo) {
  // `seq` vira a key: cada diálogo novo monta do zero (campo de texto com o valor certo).
  useDialogo.setState((s) => ({ atual: d, seq: s.seq + 1 }));
}

function fechar() {
  useDialogo.setState({ atual: null });
}

/** Desenha os diálogos no Android. No iOS não renderiza nada. */
export function HostDeDialogos() {
  const atual = useDialogo((s) => s.atual);
  const seq = useDialogo((s) => s.seq);
  if (Platform.OS === 'ios' || !atual) return null;
  return atual.tipo === 'opcoes' ? (
    <FolhaDeOpcoes key={seq} d={atual} />
  ) : (
    <PromptDeTexto key={seq} d={atual} />
  );
}

function FolhaDeOpcoes({ d }: { d: Extract<Dialogo, { tipo: 'opcoes' }> }) {
  const c = useCores();
  const insets = useSafeAreaInsets();
  const escolher = (i: number | null) => {
    fechar();
    d.resolver(i);
  };
  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => escolher(null)}>
      <Pressable style={estilos.veu} onPress={() => escolher(null)} accessibilityLabel="Fechar menu">
        <Pressable style={[estilos.folha, { backgroundColor: c.superficie, paddingBottom: insets.bottom + espaco.s }]}>
          {d.titulo ? (
            <Texto variante="pequeno" suave style={{ textAlign: 'center', padding: espaco.m }}>
              {d.titulo}
            </Texto>
          ) : null}
          {d.opcoes.map((o, i) => (
            <Pressable
              key={`${i}-${o.rotulo}`}
              accessibilityRole="button"
              onPress={() => escolher(i)}
              style={({ pressed }) => [estilos.opcao, { backgroundColor: pressed ? c.fundo : 'transparent' }]}>
              <Texto style={{ color: o.destrutiva ? c.perigo : c.texto, fontSize: fonte.corpo }}>{o.rotulo}</Texto>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => escolher(null)}
            style={({ pressed }) => [estilos.opcao, { backgroundColor: pressed ? c.fundo : 'transparent' }]}>
            <Texto suave peso="600">
              Cancelar
            </Texto>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PromptDeTexto({ d }: { d: Extract<Dialogo, { tipo: 'texto' }> }) {
  const c = useCores();
  const [texto, setTexto] = useState(d.valor);
  // O prompt fica centralizado no espaço que sobra acima do teclado.
  const [alturaTeclado, setAlturaTeclado] = useState(0);
  useEffect(() => {
    const abriu = Keyboard.addListener('keyboardDidShow', (e) => setAlturaTeclado(e.endCoordinates.height));
    const fechou = Keyboard.addListener('keyboardDidHide', () => setAlturaTeclado(0));
    return () => {
      abriu.remove();
      fechou.remove();
    };
  }, []);
  const terminar = (t: string | null) => {
    fechar();
    d.resolver(t);
  };
  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => terminar(null)}>
      <View style={[estilos.veu, { justifyContent: 'center', paddingBottom: alturaTeclado }]}>
        <View style={[estilos.caixa, { backgroundColor: c.superficie }]}>
          <Texto variante="subtitulo">{d.titulo}</Texto>
          {d.mensagem ? (
            <Texto suave variante="pequeno" style={{ marginTop: espaco.xs }}>
              {d.mensagem}
            </Texto>
          ) : null}
          <TextInput
            value={texto}
            onChangeText={setTexto}
            autoFocus
            selectTextOnFocus
            returnKeyType="done"
            onSubmitEditing={() => terminar(texto)}
            style={[estilos.campo, { color: c.texto, borderColor: c.borda, backgroundColor: c.fundo }]}
            placeholderTextColor={c.textoFraco}
          />
          <View style={estilos.botoes}>
            <Pressable accessibilityRole="button" onPress={() => terminar(null)} style={estilos.botao}>
              <Texto suave peso="600">
                Cancelar
              </Texto>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => terminar(texto)} style={estilos.botao}>
              <Texto peso="700">OK</Texto>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  veu: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  folha: {
    borderTopLeftRadius: raio.l,
    borderTopRightRadius: raio.l,
    paddingTop: espaco.s,
  },
  opcao: { paddingVertical: 16, paddingHorizontal: espaco.l, alignItems: 'center' },
  caixa: { marginHorizontal: espaco.xl, borderRadius: raio.l, padding: espaco.l },
  campo: {
    marginTop: espaco.m,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: raio.s,
    paddingHorizontal: espaco.m,
    paddingVertical: 10,
    fontSize: fonte.corpo,
  },
  botoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: espaco.s, marginTop: espaco.m },
  botao: { paddingVertical: 8, paddingHorizontal: espaco.m },
});
