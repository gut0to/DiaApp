import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, StyleSheet, useColorScheme, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { HostDeDialogos } from '@/components/dialogos';
import { Texto } from '@/components/ui';
import { configurarNotificacoes, destinoDaNotificacao } from '@/notifications';
import { useApp } from '@/state/appStore';
import { coresDoEsquema, espaco } from '@/theme';

void SplashScreen.preventAutoHideAsync();
configurarNotificacoes();

export default function RootLayout() {
  const esquema = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = coresDoEsquema(esquema);
  const router = useRouter();
  const carregado = useApp((s) => s.carregado);
  const erro = useApp((s) => s.erro);
  const onboardingConcluido = useApp((s) => s.config.onboardingConcluido);
  const resposta = Notifications.useLastNotificationResponse();

  useEffect(() => {
    void useApp.getState().iniciar();
  }, []);

  useEffect(() => {
    if (carregado) void SplashScreen.hideAsync();
  }, [carregado]);

  // Virada do dia sempre que o app volta ao primeiro plano, e a cada minuto com ele aberto
  // (quem está usando o app às 3h também precisa virar o dia).
  useEffect(() => {
    const checar = () => {
      if (useApp.getState().carregado) void useApp.getState().verificarVirada();
    };
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') checar();
    });
    const t = setInterval(() => {
      if (AppState.currentState === 'active') checar();
    }, 60_000);
    return () => {
      sub.remove();
      clearInterval(t);
    };
  }, []);

  // Tocar na notificação abre a tela certa.
  useEffect(() => {
    if (!carregado || !onboardingConcluido || !resposta) return;
    const destino = destinoDaNotificacao(resposta);
    Notifications.clearLastNotificationResponse();
    if (destino === '/cards') router.navigate('/cards');
    else if (destino === '/hoje') router.navigate('/hoje');
  }, [resposta, carregado, onboardingConcluido, router]);

  const base = esquema === 'dark' ? DarkTheme : DefaultTheme;
  const tema = {
    ...base,
    colors: { ...base.colors, background: c.fundo, card: c.fundo, text: c.texto, border: c.borda, primary: c.texto },
  };

  if (!carregado) return <View style={{ flex: 1, backgroundColor: c.fundo }} />;

  if (erro) {
    return (
      <View style={[estilos.erro, { backgroundColor: c.fundo }]}>
        <Texto variante="subtitulo">Não foi possível abrir seus dados</Texto>
        <Texto suave style={{ marginTop: espaco.s, textAlign: 'center' }}>
          {erro}
        </Texto>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={tema}>
        <StatusBar style={esquema === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: c.fundo },
            headerTintColor: c.texto,
            contentStyle: { backgroundColor: c.fundo },
          }}>
          <Stack.Protected guard={onboardingConcluido}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="bloco/[id]" options={{ title: '', headerBackTitle: 'Blocos' }} />
            <Stack.Screen
              name="subtarefa/[id]"
              options={{ presentation: 'modal', title: 'Editar', headerShown: true }}
            />
            <Stack.Screen
              name="cards"
              options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }}
            />
            <Stack.Screen name="config" options={{ presentation: 'modal', title: 'Configurações' }} />
            <Stack.Screen name="aparencia/[id]" options={{ presentation: 'modal', title: 'Ícone e cor' }} />
          </Stack.Protected>
          <Stack.Protected guard={!onboardingConcluido}>
            <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
          </Stack.Protected>
        </Stack>
        <HostDeDialogos />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const estilos = StyleSheet.create({
  erro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espaco.xxl },
});
