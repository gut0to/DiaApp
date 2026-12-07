import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { escolherOpcao } from '@/components/dialogos';
import { Contador, SeletorHorario } from '@/components/Seletores';
import { LinhaSecao, Secao, Texto } from '@/components/ui';
import { resumoDoBackup } from '@/domain/backup';
import { escolherBackup } from '@/data/backup';
import { pedirPermissao, sincronizarNotificacoes, temPermissao } from '@/notifications';
import { importarPresetNoBloco } from '@/presets/importar';
import { useApp } from '@/state/appStore';
import { agora, relogioDev } from '@/state/relogio';
import { espaco, useCores } from '@/theme';

type Editando = 'acordar' | 'fimDaTarde' | null;

async function ressincronizar() {
  const s = useApp.getState();
  await sincronizarNotificacoes(s.estado, s.subtarefas, s.config, agora());
}

export default function ConfigTela() {
  const c = useCores();
  const insets = useSafeAreaInsets();
  const config = useApp((s) => s.config);
  const blocos = useApp((s) => s.blocos);
  const [editando, setEditando] = useState<Editando>(null);
  const [permissao, setPermissao] = useState<boolean | null>(null);
  const [adiarCurto, setAdiarCurto] = useState(relogioDev.adiarCurto);
  const [deslocamento, setDeslocamento] = useState(relogioDev.deslocamentoMs);

  useFocusEffect(
    useCallback(() => {
      void temPermissao().then(setPermissao);
    }, []),
  );

  async function permitir() {
    const ok = await pedirPermissao();
    setPermissao(ok);
    if (ok) await ressincronizar();
    else {
      Alert.alert('Notificações desativadas', 'Para receber os avisos, ative as notificações do app nas configurações do celular.', [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Abrir configurações', onPress: () => void Linking.openSettings() },
      ]);
    }
  }

  async function importarPreset() {
    const deAprendizado = blocos.filter((b) => b.tipo === 'aprendizado');
    if (deAprendizado.length === 0) {
      const bloco = await useApp.getState().criarBloco('Palavras em português', 'aprendizado');
      await importarPresetNoBloco(bloco.id);
      return;
    }
    if (deAprendizado.length === 1) {
      await importarPresetNoBloco(deAprendizado[0].id);
      return;
    }
    const i = await escolherOpcao(
      deAprendizado.map((b) => ({ rotulo: b.nome })),
      'Importar para qual bloco?',
    );
    const b = i === null ? undefined : deAprendizado[i];
    if (b) await importarPresetNoBloco(b.id);
  }

  async function exportar() {
    try {
      await useApp.getState().exportarBackup();
    } catch (e) {
      Alert.alert('Não foi possível exportar', e instanceof Error ? e.message : String(e));
    }
  }

  async function importar() {
    const r = await escolherBackup();
    if (!r) return;
    if (!r.ok) {
      Alert.alert('Backup recusado', r.erro);
      return;
    }
    Alert.alert(
      'Substituir tudo?',
      `O backup tem ${resumoDoBackup(r.backup)}. Tudo o que está no app agora será substituído.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Substituir',
          style: 'destructive',
          onPress: async () => {
            try {
              await useApp.getState().restaurar(r.backup);
              Alert.alert('Pronto', 'Backup importado.');
            } catch (e) {
              Alert.alert('Falha ao importar', e instanceof Error ? e.message : String(e));
            }
          },
        },
      ],
    );
  }

  async function simularVirada() {
    const now = agora();
    const virada = new Date(now.getTime());
    virada.setHours(3, 1, 0, 0);
    if (virada.getTime() <= now.getTime()) virada.setDate(virada.getDate() + 1);
    relogioDev.adiantar(virada.getTime() - now.getTime());
    setDeslocamento(relogioDev.deslocamentoMs);
    await useApp.getState().verificarVirada();
    Alert.alert('Virada simulada', `Agora o app acha que é ${agora().toLocaleString('pt-BR')}.`);
  }

  async function zerarRelogio() {
    relogioDev.zerar();
    setDeslocamento(0);
    await useApp.getState().verificarVirada();
  }

  const versao = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.fundo }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <Secao titulo="HORÁRIOS">
        <LinhaSecao
          titulo="Horário de acordar"
          valor={config.horarioAcordar}
          onPress={() => setEditando(editando === 'acordar' ? null : 'acordar')}
        />
        {editando === 'acordar' ? (
          <View style={{ paddingVertical: espaco.m }}>
            <SeletorHorario valor={config.horarioAcordar} onChange={(h) => void useApp.getState().salvarConfig({ horarioAcordar: h })} />
          </View>
        ) : null}
        <LinhaSecao
          titulo="Aviso de fim da tarde"
          valor={config.horarioFimDaTarde}
          onPress={() => setEditando(editando === 'fimDaTarde' ? null : 'fimDaTarde')}
          ultima={editando !== 'fimDaTarde'}
        />
        {editando === 'fimDaTarde' ? (
          <View style={{ paddingVertical: espaco.m }}>
            <SeletorHorario
              valor={config.horarioFimDaTarde}
              onChange={(h) => void useApp.getState().salvarConfig({ horarioFimDaTarde: h })}
            />
          </View>
        ) : null}
      </Secao>

      <Secao titulo="NOTIFICAÇÕES">
        <LinhaSecao
          titulo={permissao ? 'Notificações ativas' : 'Permitir notificações'}
          valor={permissao ? 'manhã, adiados, fim da tarde' : undefined}
          onPress={permissao ? undefined : () => void permitir()}
          cor={permissao ? undefined : c.acoes.esquerda}
          ultima
        />
      </Secao>

      <Secao titulo="PALAVRAS">
        <LinhaSecao
          titulo="Palavras novas por dia"
          ultima={false}
          direita={
            <Contador
              valor={String(config.palavrasPorDia)}
              rotulo="palavras novas por dia (as revisões entram todas)"
              onMenos={() => void useApp.getState().salvarConfig({ palavrasPorDia: config.palavrasPorDia - 1 })}
              onMais={() => void useApp.getState().salvarConfig({ palavrasPorDia: config.palavrasPorDia + 1 })}
            />
          }
        />
        <LinhaSecao titulo="Importar preset de palavras" onPress={() => void importarPreset()} cor={c.acoes.esquerda} ultima />
      </Secao>

      <Secao titulo="BACKUP">
        <LinhaSecao titulo="Exportar backup (JSON)" onPress={() => void exportar()} cor={c.acoes.esquerda} />
        <LinhaSecao titulo="Importar backup" onPress={() => void importar()} cor={c.acoes.esquerda} ultima />
      </Secao>
      <Texto variante="legenda" fraco style={{ marginHorizontal: espaco.xl, marginTop: espaco.s }}>
        Seus dados ficam só neste celular. Exporte de vez em quando e guarde o arquivo num lugar seguro (Arquivos, iCloud Drive, Google Drive).
      </Texto>

      {__DEV__ ? (
        <>
          <Secao titulo="MODO DEV (SÓ NO EXPO GO)">
            <LinhaSecao
              titulo="Adiar só 1 minuto"
              direita={
                <Switch
                  value={adiarCurto}
                  onValueChange={(v) => {
                    relogioDev.adiarCurto = v;
                    setAdiarCurto(v);
                  }}
                />
              }
            />
            <LinhaSecao titulo="Simular virada do dia (03:01)" onPress={() => void simularVirada()} cor={c.acoes.esquerda} />
            <LinhaSecao
              titulo="Voltar o relógio ao normal"
              valor={deslocamento ? `+${Math.round(deslocamento / 3_600_000)} h` : 'normal'}
              onPress={deslocamento ? () => void zerarRelogio() : undefined}
              ultima
            />
          </Secao>
        </>
      ) : null}

      <Secao titulo="SOBRE">
        <LinhaSecao titulo="Desenrola" valor={`versão ${versao}`} ultima />
      </Secao>
    </ScrollView>
  );
}
