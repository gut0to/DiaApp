import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { horarioDeHoje, lerHorario, proximaVirada } from '@/domain/dia';
import { itensEmHoje } from '@/domain/fila';
import type { Config, Efeito, EstadoDoDia, Subtarefa } from '@/domain/types';
import { agora } from '@/state/relogio';

const ID_MANHA = 'manha';
const ID_FIM_DA_TARDE = 'fimDaTarde';
const idAdiado = (subtarefaId: string) => `adiado:${subtarefaId}`;

export type DestinoNotificacao = '/cards' | '/hoje';

/** Android 8+ só mostra notificação dentro de um canal; precisa existir antes do pedido de permissão. */
async function criarCanalAndroid(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Lembretes',
    // eslint-disable-next-line import/namespace -- reexportado via `export *`, o plugin não enxerga
    importance: Notifications.AndroidImportance.HIGH,
  });
}

export function configurarNotificacoes(): void {
  void criarCanalAndroid().catch(() => {});
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function temPermissao(): Promise<boolean> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.granted;
  } catch {
    return false;
  }
}

/** Pede a permissão de notificação (iOS e Android 13+). Se negar, o app funciona igual, só sem avisos. */
export async function pedirPermissao(): Promise<boolean> {
  try {
    const atual = await Notifications.getPermissionsAsync();
    if (atual.granted) return true;
    if (!atual.canAskAgain) return false;
    const r = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    return r.granted;
  } catch {
    return false;
  }
}

async function cancelar(id: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // nada agendado com esse id
  }
}

async function agendarEm(id: string, titulo: string, corpo: string, quando: Date, url: DestinoNotificacao) {
  // Relógio do app (pode estar adiantado no modo dev), igual ao resto da lógica.
  if (quando.getTime() <= agora().getTime()) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title: titulo, body: corpo, data: { url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quando },
    });
  } catch {
    // sem permissão: segue sem aviso
  }
}

export async function agendarManha(config: Config): Promise<void> {
  await cancelar(ID_MANHA);
  if (!(await temPermissao())) return;
  const { hora, minuto } = lerHorario(config.horarioAcordar);
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: ID_MANHA,
      content: { title: 'Bom dia', body: 'Seus cards de hoje estão prontos.', data: { url: '/cards' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: hora, minute: minuto },
    });
  } catch {
    // sem permissão
  }
}

export async function agendarAdiado(subtarefaId: string, texto: string, em: string): Promise<void> {
  if (!(await temPermissao())) return;
  await agendarEm(idAdiado(subtarefaId), 'Voltou', texto, new Date(em), '/cards');
}

export async function cancelarAdiado(subtarefaId: string): Promise<void> {
  await cancelar(idAdiado(subtarefaId));
}

/** Se houver itens em Hoje e ainda não passou do horário, (re)agenda; se Hoje esvaziou, cancela. */
export async function reavaliarFimDaTarde(estado: EstadoDoDia, config: Config, agora: Date): Promise<void> {
  await cancelar(ID_FIM_DA_TARDE);
  const n = itensEmHoje(estado).length;
  if (n === 0 || !(await temPermissao())) return;
  const quando = horarioDeHoje(agora, config.horarioFimDaTarde);
  if (quando.getTime() <= agora.getTime()) return;
  const corpo = n === 1 ? 'Ainda tem 1 coisa no Dinâmico.' : `Ainda tem ${n} coisas no Dinâmico.`;
  await agendarEm(ID_FIM_DA_TARDE, 'Fim da tarde', corpo, quando, '/hoje');
}

export async function executarEfeitos(
  efeitos: Efeito[],
  ctx: { estado: EstadoDoDia; config: Config; agora: Date },
): Promise<void> {
  for (const e of efeitos) {
    if (e.tipo === 'agendarAdiado') await agendarAdiado(e.subtarefaId, e.texto, e.em);
    else if (e.tipo === 'cancelarAdiado') await cancelarAdiado(e.subtarefaId);
    else await reavaliarFimDaTarde(ctx.estado, ctx.config, ctx.agora);
  }
}

/**
 * Refaz todos os agendamentos a partir do estado atual (abrir app, virada, importar, pular bloco).
 * `ignorar`: subtarefas de blocos pulados hoje, que não voltam hoje.
 */
export async function sincronizarNotificacoes(
  estado: EstadoDoDia,
  subtarefas: Subtarefa[],
  config: Config,
  agora: Date,
  ignorar: ReadonlySet<string> = new Set(),
): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    return;
  }
  if (!(await temPermissao())) return;
  await agendarManha(config);
  const virada = proximaVirada(agora).getTime();
  const textos = new Map(subtarefas.map((s) => [s.id, s.texto]));
  for (const item of Object.values(estado.itens)) {
    if (item.status !== 'adiado' || !item.adiadoAte || ignorar.has(item.subtarefaId)) continue;
    const t = new Date(item.adiadoAte).getTime();
    if (t > agora.getTime() && t < virada) {
      await agendarAdiado(item.subtarefaId, textos.get(item.subtarefaId) ?? 'Item adiado', item.adiadoAte);
    }
  }
  await reavaliarFimDaTarde(estado, config, agora);
}

export function destinoDaNotificacao(resposta: Notifications.NotificationResponse): DestinoNotificacao | null {
  const url: unknown = resposta.notification.request.content.data?.url;
  return url === '/cards' || url === '/hoje' ? url : null;
}
