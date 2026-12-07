import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';

import { aplicarGesto, desmarcarFeitoNaListaHoje, marcarFeitoNaListaHoje } from '@/domain/acoes';
import type { Backup } from '@/domain/backup';
import { aplicarCamposDoGesto, aplicarLado, efeitosInversos, passoDoResultado, type Passo } from '@/domain/desfazer';
import { diaLogico } from '@/domain/dia';
import { alternarPulo, puladosDoDia, subtarefasPuladas, type BlocosPulados } from '@/domain/fila';
import { ultimoFeitoDoDia } from '@/domain/historico';
import { mover, ordemNoFim } from '@/domain/ordem';
import { sementesQueFaltam } from '@/domain/sementes';
import {
  aparenciaPadrao,
  ADIAR_MINUTOS,
  CONFIG_PADRAO,
  limitarPalavrasPorDia,
  type Bloco,
  type Config,
  type EstadoDoDia,
  type EventoHistorico,
  type Gesto,
  type Subtarefa,
  type TipoBloco,
} from '@/domain/types';
import { reconciliarDia, virarDia } from '@/domain/virada';
import { exportarBackup, restaurarBackup } from '@/data/backup';
import { obterDb } from '@/data/db';
import { blocosRepo } from '@/data/repos/blocosRepo';
import { configRepo } from '@/data/repos/configRepo';
import { estadoRepo } from '@/data/repos/estadoRepo';
import { historicoRepo } from '@/data/repos/historicoRepo';
import { subtarefasRepo } from '@/data/repos/subtarefasRepo';
import {
  agendarManha,
  cancelarAdiado,
  executarEfeitos,
  reavaliarFimDaTarde,
  sincronizarNotificacoes,
} from '@/notifications';

import { agora, minutosDeAdiar } from './relogio';

export interface PalavraNova {
  texto: string;
  significado: string | null;
  exemplo: string | null;
}

interface AppState {
  carregado: boolean;
  erro: string | null;
  config: Config;
  blocos: Bloco[];
  subtarefas: Subtarefa[];
  estado: EstadoDoDia;
  /** Eventos do dia corrente (para a lista Hoje e o "Continuar"). */
  eventosDoDia: EventoHistorico[];
  /** Blocos pulados hoje ("Pular bloco hoje"). Só vale se `dia` for o dia corrente. */
  pulados: BlocosPulados | null;

  iniciar(): Promise<void>;
  verificarVirada(): Promise<void>;

  criarBloco(nome: string, tipo: TipoBloco): Promise<Bloco>;
  salvarBloco(bloco: Bloco): Promise<void>;
  apagarBloco(id: string): Promise<void>;
  moverBloco(id: string, destino: number): Promise<void>;
  /** Tira (ou devolve) o bloco inteiro da fila de hoje. Amanhã ele volta normal. */
  pularBlocoHoje(id: string, pular: boolean): Promise<void>;

  criarSubtarefa(blocoId: string, campos: Partial<Subtarefa> & { texto: string }): Promise<Subtarefa>;
  salvarSubtarefa(s: Subtarefa): Promise<void>;
  apagarSubtarefa(id: string): Promise<void>;
  moverSubtarefa(blocoId: string, id: string, destino: number): Promise<void>;
  importarPalavras(blocoId: string, palavras: PalavraNova[]): Promise<number>;

  decidir(subtarefaId: string, gesto: Gesto): Promise<Passo | null>;
  aplicarPasso(passo: Passo, lado: 'antes' | 'depois'): Promise<void>;
  marcarFeitoHoje(subtarefaId: string): Promise<void>;
  desmarcarFeitoHoje(subtarefaId: string): Promise<void>;

  salvarConfig(parcial: Partial<Config>): Promise<void>;
  restaurar(backup: Backup): Promise<void>;
  listarHistorico(): Promise<EventoHistorico[]>;
  exportarBackup(): Promise<void>;
}

const ESTADO_VAZIO: EstadoDoDia = { dia: '', itens: {} };

function textoLimpo(t: string): string {
  return t.replace(/\s+/g, ' ').trim();
}

export const useApp = create<AppState>()((set, get) => {
  /** Reconcilia o estado do dia depois de uma edição estrutural e grava. */
  async function reconciliarEGravar(): Promise<void> {
    const { estado, blocos, subtarefas, config } = get();
    if (!estado.dia) return;
    const novo = reconciliarDia(estado, blocos, subtarefas, config);
    set({ estado: novo });
    const db = await obterDb();
    await db.withTransactionAsync(() => estadoRepo.substituir(db, novo));
    await reavaliarFimDaTarde(novo, config, agora());
  }

  function acharSubEBloco(subtarefaId: string): { sub: Subtarefa; bloco: Bloco } | null {
    const { subtarefas, blocos } = get();
    const sub = subtarefas.find((s) => s.id === subtarefaId);
    const bloco = sub ? blocos.find((b) => b.id === sub.blocoId) : undefined;
    return sub && bloco ? { sub, bloco } : null;
  }

  function trocarSubtarefa(s: Subtarefa): void {
    set({ subtarefas: get().subtarefas.map((x) => (x.id === s.id ? s : x)) });
  }

  /**
   * Cria os blocos iniciais uma vez só (D32): num app novo, todos; num app que já tem dados,
   * só os que faltam pelo nome. Depois marca na config, para que apagar um não o recrie.
   */
  async function semearSePreciso(): Promise<void> {
    const { config, blocos, subtarefas } = get();
    if (config.blocosSemeados) return;
    const criadoEm = agora().toISOString();
    let ordem = ordemNoFim(blocos);
    const novosBlocos: Bloco[] = [];
    const novasSubs: Subtarefa[] = [];
    for (const semente of sementesQueFaltam(blocos)) {
      const bloco: Bloco = {
        id: randomUUID(),
        nome: semente.nome,
        tipo: semente.tipo,
        ordem: ordem++,
        diasSemana: [],
        icone: semente.icone,
        cor: semente.cor,
        rotinaPadrao: semente.rotinaPadrao ?? false,
        dataPadrao: semente.dataPadrao ?? false,
        criadoEm,
      };
      novosBlocos.push(bloco);
      (semente.itens ?? []).forEach((texto, i) => {
        novasSubs.push({
          id: randomUUID(),
          blocoId: bloco.id,
          texto,
          ordem: i + 1,
          rotina: false,
          dataMarcada: null,
          concluidaEm: null,
          significado: null,
          exemplo: null,
          vistaEm: null,
          intervaloDias: 0,
          proximaRevisao: null,
          criadoEm,
        });
      });
    }
    const novaConfig: Config = { ...config, blocosSemeados: true };
    const db = await obterDb();
    await db.withTransactionAsync(async () => {
      for (const b of novosBlocos) await blocosRepo.salvar(db, b);
      for (const sub of novasSubs) await subtarefasRepo.salvar(db, sub);
      await configRepo.salvar(db, novaConfig);
    });
    set({ config: novaConfig, blocos: [...blocos, ...novosBlocos], subtarefas: [...subtarefas, ...novasSubs] });
  }

  /** Reagenda as notificações sem os adiados dos blocos pulados hoje. */
  async function sincronizarComPulados(): Promise<void> {
    const { estado, subtarefas, config, pulados } = get();
    const ignorar = subtarefasPuladas(subtarefas, puladosDoDia(pulados, estado.dia));
    await sincronizarNotificacoes(estado, subtarefas, config, agora(), ignorar);
  }

  /** Itens da lista Dinâmico com um marcar/desmarcar em andamento (toque duplo rápido). */
  const alternando = new Set<string>();

  async function umPorVez(subtarefaId: string, acao: () => Promise<void>): Promise<void> {
    if (alternando.has(subtarefaId)) return;
    alternando.add(subtarefaId);
    try {
      await acao();
    } finally {
      alternando.delete(subtarefaId);
    }
  }

  let viradaEmAndamento: Promise<void> | null = null;

  async function virarSePreciso(): Promise<void> {
    const { estado, blocos, subtarefas, config } = get();
    const now = agora();
    const hoje = diaLogico(now);
    if (estado.dia === hoje) return;
    const novo = virarDia(estado.dia ? estado : null, blocos, subtarefas, config, now);
    const db = await obterDb();
    await db.withTransactionAsync(() => estadoRepo.substituir(db, novo));
    set({ estado: novo, eventosDoDia: [] });
    if (get().carregado) await sincronizarNotificacoes(novo, subtarefas, config, now);
  }

  return {
    carregado: false,
    erro: null,
    config: { ...CONFIG_PADRAO },
    blocos: [],
    subtarefas: [],
    estado: ESTADO_VAZIO,
    eventosDoDia: [],
    pulados: null,

    async iniciar() {
      try {
        const db = await obterDb();
        const [config, blocos, subtarefas, estadoSalvo, pulados] = await Promise.all([
          configRepo.carregar(db),
          blocosRepo.listar(db),
          subtarefasRepo.listar(db),
          estadoRepo.carregar(db),
          configRepo.carregarPulados(db),
        ]);
        const eventosDoDia = estadoSalvo ? await historicoRepo.listarDoDia(db, estadoSalvo.dia) : [];
        set({ config, blocos, subtarefas, estado: estadoSalvo ?? ESTADO_VAZIO, eventosDoDia, pulados });
        await semearSePreciso();
        await get().verificarVirada();
        set({ carregado: true });
        await sincronizarComPulados();
      } catch (e) {
        set({ erro: e instanceof Error ? e.message : String(e), carregado: true });
      }
    },

    verificarVirada() {
      // Trava: chamadas simultâneas (intervalo + voltar ao app) compartilham a mesma virada.
      viradaEmAndamento ??= virarSePreciso().finally(() => {
        viradaEmAndamento = null;
      });
      return viradaEmAndamento;
    },

    async criarBloco(nome, tipo) {

      const bloco: Bloco = {
        id: randomUUID(),
        nome: textoLimpo(nome) || 'Sem nome',
        tipo,
        ordem: ordemNoFim(get().blocos),
        diasSemana: [],
        ...aparenciaPadrao(tipo),
        rotinaPadrao: false,
        dataPadrao: false,
        criadoEm: agora().toISOString(),
      };
      const db = await obterDb();
      await blocosRepo.salvar(db, bloco);
      set({ blocos: [...get().blocos, bloco] });
      return bloco;
    },

    async salvarBloco(bloco) {
      const limpo = { ...bloco, nome: textoLimpo(bloco.nome) || 'Sem nome' };
      const db = await obterDb();
      await blocosRepo.salvar(db, limpo);
      set({ blocos: get().blocos.map((b) => (b.id === limpo.id ? limpo : b)) });
      await reconciliarEGravar();
    },

    async apagarBloco(id) {
      const apagadas = get().subtarefas.filter((s) => s.blocoId === id);
      const db = await obterDb();
      await blocosRepo.apagar(db, id);
      set({
        blocos: get().blocos.filter((b) => b.id !== id),
        subtarefas: get().subtarefas.filter((s) => s.blocoId !== id),
      });
      await reconciliarEGravar();
      for (const s of apagadas) await cancelarAdiado(s.id);
    },

    async moverBloco(id, destino) {
      const alterados = mover(get().blocos, id, destino);
      if (alterados.length === 0) return;
      const porId = new Map(alterados.map((b) => [b.id, b]));
      set({ blocos: get().blocos.map((b) => porId.get(b.id) ?? b).sort((a, b) => a.ordem - b.ordem) });
      const db = await obterDb();
      await db.withTransactionAsync(() => blocosRepo.atualizarOrdens(db, alterados));
    },

    async pularBlocoHoje(id, pular) {
      const dia = get().estado.dia;
      if (!dia) return;
      const pulados = alternarPulo(get().pulados, dia, id, pular);
      set({ pulados });
      const db = await obterDb();
      await configRepo.salvarPulados(db, pulados);
      await sincronizarComPulados();
    },

    async criarSubtarefa(blocoId, campos) {
      const doBloco = get().subtarefas.filter((s) => s.blocoId === blocoId);
      const sub: Subtarefa = {
        id: randomUUID(),
        blocoId,
        texto: textoLimpo(campos.texto),
        ordem: ordemNoFim(doBloco),
        rotina: campos.rotina ?? get().blocos.find((b) => b.id === blocoId)?.rotinaPadrao ?? false,
        dataMarcada: campos.dataMarcada ?? null,
        concluidaEm: null,
        significado: campos.significado ?? null,
        exemplo: campos.exemplo ?? null,
        vistaEm: null,
        intervaloDias: 0,
        proximaRevisao: null,
        criadoEm: agora().toISOString(),
      };
      const db = await obterDb();
      await subtarefasRepo.salvar(db, sub);
      set({ subtarefas: [...get().subtarefas, sub] });
      await reconciliarEGravar();
      return sub;
    },

    async salvarSubtarefa(s) {
      const anterior = get().subtarefas.find((x) => x.id === s.id);
      const mudouDeBloco = anterior !== undefined && anterior.blocoId !== s.blocoId;
      const ordem = mudouDeBloco ? ordemNoFim(get().subtarefas.filter((x) => x.blocoId === s.blocoId)) : s.ordem;
      const destino = get().blocos.find((b) => b.id === s.blocoId);
      // Palavra não tem rotina nem data marcada: ao ir para um bloco de aprendizado, zera.
      const extras = destino?.tipo === 'aprendizado' ? { rotina: false, dataMarcada: null } : {};
      const limpa = { ...s, ...extras, ordem, texto: textoLimpo(s.texto) || s.texto };
      const db = await obterDb();
      await subtarefasRepo.salvar(db, limpa);
      trocarSubtarefa(limpa);
      await reconciliarEGravar();
    },

    async apagarSubtarefa(id) {
      const db = await obterDb();
      await subtarefasRepo.apagar(db, id);
      set({ subtarefas: get().subtarefas.filter((s) => s.id !== id) });
      await reconciliarEGravar();
      await cancelarAdiado(id);
    },

    async moverSubtarefa(blocoId, id, destino) {
      // Só as ativas: o destino vem da lista visível (sem as pontuais já concluídas).
      const doBloco = get().subtarefas.filter((s) => s.blocoId === blocoId && s.concluidaEm === null);
      const alterados = mover(doBloco, id, destino);
      if (alterados.length === 0) return;
      const porId = new Map(alterados.map((s) => [s.id, s]));
      set({ subtarefas: get().subtarefas.map((s) => porId.get(s.id) ?? s) });
      const db = await obterDb();
      await db.withTransactionAsync(() => subtarefasRepo.atualizarOrdens(db, alterados));
    },

    async importarPalavras(blocoId, palavras) {
      const existentes = new Set(
        get()
          .subtarefas.filter((s) => s.blocoId === blocoId)
          .map((s) => textoLimpo(s.texto).toLocaleLowerCase('pt-BR')),
      );
      let ordem = ordemNoFim(get().subtarefas.filter((s) => s.blocoId === blocoId));
      const criadoEm = agora().toISOString();
      const novas: Subtarefa[] = [];
      for (const p of palavras) {
        const chave = textoLimpo(p.texto).toLocaleLowerCase('pt-BR');
        if (!chave || existentes.has(chave)) continue;
        existentes.add(chave);
        novas.push({
          id: randomUUID(),
          blocoId,
          texto: textoLimpo(p.texto),
          ordem: ordem++,
          rotina: false,
          dataMarcada: null,
          concluidaEm: null,
          significado: p.significado,
          exemplo: p.exemplo,
          vistaEm: null,
          intervaloDias: 0,
          proximaRevisao: null,
          criadoEm,
        });
      }
      if (novas.length > 0) {
        const db = await obterDb();
        await db.withTransactionAsync(async () => {
          for (const s of novas) await subtarefasRepo.salvar(db, s);
        });
        set({ subtarefas: [...get().subtarefas, ...novas] });
        await reconciliarEGravar();
      }
      return novas.length;
    },

    async decidir(subtarefaId, gesto) {
      const achado = acharSubEBloco(subtarefaId);
      if (!achado) return null;
      const now = agora();
      const r = aplicarGesto({
        estado: get().estado,
        subtarefa: achado.sub,
        bloco: achado.bloco,
        gesto,
        agora: now,
        eventoId: randomUUID(),
        adiarMinutos: minutosDeAdiar(ADIAR_MINUTOS),
      });
      const db = await obterDb();
      await db.withTransactionAsync(async () => {
        await estadoRepo.salvarItem(db, r.estado.dia, r.itemDepois);
        if (r.subtarefa !== r.subtarefaAntes) await subtarefasRepo.salvar(db, r.subtarefa);
        if (r.evento) await historicoRepo.salvar(db, r.evento);
      });
      set({ estado: r.estado, eventosDoDia: r.evento ? [...get().eventosDoDia, r.evento] : get().eventosDoDia });
      trocarSubtarefa(r.subtarefa);
      await executarEfeitos(r.efeitos, { estado: r.estado, config: get().config, agora: now });
      return passoDoResultado(r);
    },

    async aplicarPasso(passo, lado) {
      const now = agora();
      const estado = aplicarLado(get().estado, passo, lado);
      const atual = get().subtarefas.find((s) => s.id === passo[lado].subtarefa.id);
      const sub = atual ? aplicarCamposDoGesto(atual, passo[lado].subtarefa) : null;
      const db = await obterDb();
      await db.withTransactionAsync(async () => {
        await estadoRepo.salvarItem(db, estado.dia, passo[lado].item);
        if (sub) await subtarefasRepo.salvar(db, sub);
        if (passo.evento) {
          if (lado === 'antes') await historicoRepo.apagar(db, passo.evento.id);
          else await historicoRepo.salvar(db, passo.evento);
        }
      });
      const evento = passo.evento;
      const semEvento = get().eventosDoDia.filter((e) => e.id !== evento?.id);
      set({ estado, eventosDoDia: lado === 'depois' && evento ? [...semEvento, evento] : semEvento });
      if (sub) trocarSubtarefa(sub);
      const efeitos = lado === 'antes' ? efeitosInversos(passo.efeitos, now) : passo.efeitos;
      await executarEfeitos(efeitos, { estado, config: get().config, agora: now });
    },

    marcarFeitoHoje(subtarefaId) {
      return umPorVez(subtarefaId, async () => {
        const achado = acharSubEBloco(subtarefaId);
        if (!achado || get().estado.itens[subtarefaId]?.status !== 'hoje') return;
        const now = agora();
        const r = marcarFeitoNaListaHoje({
          estado: get().estado,
          subtarefa: achado.sub,
          bloco: achado.bloco,
          agora: now,
          eventoId: randomUUID(),
      });
      const db = await obterDb();
      await db.withTransactionAsync(async () => {
        await estadoRepo.salvarItem(db, r.estado.dia, r.itemDepois);
        await subtarefasRepo.salvar(db, r.subtarefa);
        if (r.evento) await historicoRepo.salvar(db, r.evento);
      });
      set({ estado: r.estado, eventosDoDia: r.evento ? [...get().eventosDoDia, r.evento] : get().eventosDoDia });
      trocarSubtarefa(r.subtarefa);
      await executarEfeitos(r.efeitos, { estado: r.estado, config: get().config, agora: now });
      });
    },

    desmarcarFeitoHoje(subtarefaId) {
      return umPorVez(subtarefaId, async () => {
        const achado = acharSubEBloco(subtarefaId);
        if (!achado) return;
        const now = agora();
        const { estado, eventosDoDia } = get();
        const r = desmarcarFeitoNaListaHoje(estado, achado.sub);
        const evento = ultimoFeitoDoDia(eventosDoDia, subtarefaId, estado.dia);
        const db = await obterDb();
        await db.withTransactionAsync(async () => {
          const item = r.estado.itens[subtarefaId];
          if (item) await estadoRepo.salvarItem(db, r.estado.dia, item);
          await subtarefasRepo.salvar(db, r.subtarefa);
          if (evento) await historicoRepo.apagar(db, evento.id);
      });
      set({ estado: r.estado, eventosDoDia: eventosDoDia.filter((e) => e.id !== evento?.id) });
      trocarSubtarefa(r.subtarefa);
      await executarEfeitos(r.efeitos, { estado: r.estado, config: get().config, agora: now });
      });
    },

    async salvarConfig(parcial) {
      const anterior = get().config;
      const config: Config = {
        ...anterior,
        ...parcial,
        palavrasPorDia: limitarPalavrasPorDia(parcial.palavrasPorDia ?? anterior.palavrasPorDia),
      };
      const db = await obterDb();
      await configRepo.salvar(db, config);
      set({ config });
      if (config.horarioAcordar !== anterior.horarioAcordar) await agendarManha(config);
      if (config.horarioFimDaTarde !== anterior.horarioFimDaTarde) {
        await reavaliarFimDaTarde(get().estado, config, agora());
      }
      if (config.palavrasPorDia !== anterior.palavrasPorDia) await reconciliarEGravar();
    },

    async listarHistorico() {
      const db = await obterDb();
      return historicoRepo.listar(db);
    },

    async exportarBackup() {
      const db = await obterDb();
      await exportarBackup(db, agora());
    },

    async restaurar(backup) {
      const db = await obterDb();
      await restaurarBackup(db, backup);
      // Não volta para carregado:false: isso desmontaria a navegação no meio da tela de config.
      set({ estado: ESTADO_VAZIO, erro: null });
      await get().iniciar();
      // iniciar() guarda o erro em vez de lançar; aqui ele precisa chegar à tela de configurações.
      const erro = get().erro;
      if (erro) throw new Error(erro);
    },
  };
});
