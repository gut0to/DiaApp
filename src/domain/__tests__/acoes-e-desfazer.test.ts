import { aplicarGesto, desmarcarFeitoNaListaHoje, marcarFeitoNaListaHoje } from '../acoes';
import {
  aplicarLado,
  desfazer,
  efeitosInversos,
  passoDoResultado,
  PILHAS_VAZIAS,
  refazer,
  registrarPasso,
} from '../desfazer';
import { montarFila } from '../fila';
import { virarDia } from '../virada';
import { bloco, config, em, sub } from './fabricas';

const AGORA = em(2026, 12, 2, 10);

function cenario(p: Parameters<typeof sub>[1] = {}, tipo: 'tarefa' | 'aprendizado' = 'tarefa') {
  const b = bloco({ id: 'b', nome: 'Guto', tipo });
  const s = sub('b', { id: 'x', texto: 'Ligar fornecedor', ...p });
  const estado = virarDia(null, [b], [s], config(), AGORA);
  return { b, s, estado };
}

describe('gestos: bloco de tarefa', () => {
  it('cima → Hoje, com evento "hoje" e reavaliação do aviso de fim da tarde', () => {
    const { b, s, estado } = cenario();
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'cima', agora: AGORA, eventoId: 'e' });
    expect(r.estado.itens.x.status).toBe('hoje');
    expect(r.evento).toMatchObject({ acao: 'hoje', textoSnapshot: 'Ligar fornecedor', blocoNomeSnapshot: 'Guto' });
    expect(r.efeitos).toContainEqual({ tipo: 'reavaliarFimDaTarde' });
  });

  it('esquerda → adia 2 h e agenda notificação', () => {
    const { b, s, estado } = cenario();
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'esquerda', agora: AGORA, eventoId: 'e' });
    const volta = new Date(AGORA.getTime() + 2 * 3600_000).toISOString();
    expect(r.estado.itens.x).toMatchObject({ status: 'adiado', adiadoAte: volta });
    expect(r.efeitos).toContainEqual({ tipo: 'agendarAdiado', subtarefaId: 'x', texto: 'Ligar fornecedor', em: volta });
  });

  it('esquerda sem limite: adiar de novo um adiado vencido reagenda', () => {
    const { b, s, estado } = cenario();
    const r1 = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'esquerda', agora: AGORA, eventoId: 'e1' });
    const depois = new Date(AGORA.getTime() + 2.5 * 3600_000);
    expect(montarFila(r1.estado, [b], [s], depois)[0].voltouDoAdiamento).toBe(true);
    const r2 = aplicarGesto({ estado: r1.estado, subtarefa: s, bloco: b, gesto: 'esquerda', agora: depois, eventoId: 'e2' });
    expect(r2.estado.itens.x.status).toBe('adiado');
    expect(r2.efeitos.map((e) => e.tipo)).toEqual(['cancelarAdiado', 'agendarAdiado']);
  });

  it('direita em pontual → feito e concluída (sai de vez)', () => {
    const { b, s, estado } = cenario();
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'direita', agora: AGORA, eventoId: 'e' });
    expect(r.estado.itens.x.status).toBe('feito');
    expect(r.subtarefa.concluidaEm).toBe(AGORA.toISOString());
    expect(r.evento?.acao).toBe('feito');
  });

  it('direita em rotina → feito sem concluir (volta amanhã)', () => {
    const { b, s, estado } = cenario({ rotina: true });
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'direita', agora: AGORA, eventoId: 'e' });
    expect(r.subtarefa.concluidaEm).toBeNull();
    const amanha = virarDia(r.estado, [b], [r.subtarefa], config(), em(2026, 12, 3, 8));
    expect(amanha.itens.x).toMatchObject({ status: 'pendente', origem: 'rotina' });
  });

  it('baixo → não hoje; volta amanhã no fim do bloco', () => {
    const { b, s, estado } = cenario();
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'baixo', agora: AGORA, eventoId: 'e' });
    expect(r.estado.itens.x.status).toBe('naoHoje');
    const amanha = virarDia(r.estado, [b], [s], config(), em(2026, 12, 3, 8));
    expect(amanha.itens.x.origem).toBe('naoHojeOntem');
  });
});

describe('gestos: palavra (aprendizado)', () => {
  it('direita = fácil (intervalo mínimo de 4 dias)', () => {
    const { b, s, estado } = cenario({}, 'aprendizado');
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'direita', agora: AGORA, eventoId: 'e' });
    expect(r.evento?.acao).toBe('facil');
    expect(r.subtarefa.vistaEm).toBe(AGORA.toISOString());
    expect(r.subtarefa.intervaloDias).toBe(4);
    expect(r.estado.itens.x.status).toBe('feito');
  });

  it('cima = médio, esquerda = difícil (volta amanhã, sem adiar 2 h)', () => {
    const { b, s, estado } = cenario({}, 'aprendizado');
    const medio = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'cima', agora: AGORA, eventoId: 'e' });
    expect(medio.evento?.acao).toBe('medio');
    expect(medio.subtarefa.intervaloDias).toBe(2);
    const dificil = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'esquerda', agora: AGORA, eventoId: 'e' });
    expect(dificil.evento?.acao).toBe('dificil');
    expect(dificil.subtarefa.intervaloDias).toBe(1);
    expect(dificil.estado.itens.x.status).toBe('feito');
    expect(dificil.efeitos.some((e) => e.tipo === 'agendarAdiado')).toBe(false);
  });
});

describe('lista Hoje', () => {
  it('marcar feito e desmarcar no mesmo dia volta exatamente para Hoje', () => {
    const { b, s, estado } = cenario();
    const r1 = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'cima', agora: AGORA, eventoId: 'e1' });
    const r2 = marcarFeitoNaListaHoje({ estado: r1.estado, subtarefa: s, bloco: b, agora: AGORA, eventoId: 'e2' });
    expect(r2.estado.itens.x.status).toBe('feito');
    expect(r2.subtarefa.concluidaEm).not.toBeNull();
    const r3 = desmarcarFeitoNaListaHoje(r2.estado, r2.subtarefa);
    expect(r3.estado.itens.x.status).toBe('hoje');
    expect(r3.subtarefa.concluidaEm).toBeNull();
  });
});

describe('desfazer / refazer', () => {
  it('desfazer adiamento: notificação cancelada, evento removido e card volta', () => {
    const { b, s, estado } = cenario();
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'esquerda', agora: AGORA, eventoId: 'e' });
    const pilhas = registrarPasso(PILHAS_VAZIAS, passoDoResultado(r));
    const d = desfazer(pilhas);
    expect(d).not.toBeNull();
    if (!d) return;
    const volta = aplicarLado(r.estado, d.passo, 'antes');
    expect(volta.itens.x.status).toBe('pendente');
    expect(montarFila(volta, [b], [d.passo.antes.subtarefa], AGORA).map((c) => c.subtarefa.id)).toEqual(['x']);
    expect(d.passo.evento?.id).toBe('e'); // a camada de dados apaga este evento
    expect(efeitosInversos(d.passo.efeitos, AGORA)).toContainEqual(
      expect.objectContaining({ tipo: 'cancelarAdiado', subtarefaId: 'x' }),
    );
  });

  it('desfazer → refazer → desfazer: estado volta exatamente ao original', () => {
    const { b, s, estado: original } = cenario();
    const r1 = aplicarGesto({ estado: original, subtarefa: s, bloco: b, gesto: 'direita', agora: AGORA, eventoId: 'e1' });
    let pilhas = registrarPasso(PILHAS_VAZIAS, passoDoResultado(r1));
    let estado = r1.estado;

    const d1 = desfazer(pilhas);
    if (!d1) throw new Error('sem passo');
    estado = aplicarLado(estado, d1.passo, 'antes');
    pilhas = d1.pilhas;

    const f = refazer(pilhas);
    if (!f) throw new Error('sem passo');
    estado = aplicarLado(estado, f.passo, 'depois');
    pilhas = f.pilhas;
    expect(estado).toEqual(r1.estado);
    expect(f.passo.depois.subtarefa.concluidaEm).not.toBeNull();

    const d2 = desfazer(pilhas);
    if (!d2) throw new Error('sem passo');
    estado = aplicarLado(estado, d2.passo, 'antes');
    expect(estado).toEqual(original);
    expect(d2.passo.antes.subtarefa).toEqual(s);
  });

  it('vários passos e gesto novo limpa o refazer', () => {
    const { b, s, estado } = cenario();
    const r = aplicarGesto({ estado, subtarefa: s, bloco: b, gesto: 'baixo', agora: AGORA, eventoId: 'e' });
    let p = registrarPasso(PILHAS_VAZIAS, passoDoResultado(r));
    p = registrarPasso(p, passoDoResultado(r));
    expect(p.desfazer).toHaveLength(2);
    const d = desfazer(p);
    expect(d?.pilhas.refazer).toHaveLength(1);
    if (!d) return;
    expect(registrarPasso(d.pilhas, passoDoResultado(r)).refazer).toHaveLength(0);
  });

  it('desfazer o resolver de um adiado reagenda a notificação dele', () => {
    const futuro = new Date(AGORA.getTime() + 3600_000).toISOString();
    const inv = efeitosInversos([{ tipo: 'cancelarAdiado', subtarefaId: 'x', texto: 't', em: futuro }], AGORA);
    expect(inv).toEqual([{ tipo: 'agendarAdiado', subtarefaId: 'x', texto: 't', em: futuro }]);
  });
});
