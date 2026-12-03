import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { somarDias } from '@/domain/dia';
import type { DiaISO } from '@/domain/types';
import { espaco, raio, useCores } from '@/theme';
import { DIAS_LETRA, DIAS_CURTOS, rotuloData } from '@/util/formato';
import { diaParaData } from '@/domain/dia';

import { BotaoIcone, Texto } from './ui';

function vibrar() {
  void Haptics.selectionAsync();
}

/** Dias da semana do bloco. Nenhum marcado = todos os dias. */
export function DiasSemana({ valor, onChange }: { valor: number[]; onChange: (dias: number[]) => void }) {
  const c = useCores();
  const todos = valor.length === 0 || valor.length === 7;
  return (
    <View style={estilos.linhaDias}>
      {DIAS_LETRA.map((letra, d) => {
        const ativo = todos || valor.includes(d);
        return (
          <Pressable
            key={d}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: ativo }}
            accessibilityLabel={DIAS_CURTOS[d]}
            onPress={() => {
              vibrar();
              const base = todos ? [0, 1, 2, 3, 4, 5, 6] : valor;
              const novo = base.includes(d) ? base.filter((x) => x !== d) : [...base, d];
              onChange(novo.length === 7 || novo.length === 0 ? [] : novo.sort());
            }}
            style={[
              estilos.dia,
              { backgroundColor: ativo ? c.destaque : c.superficieAlta, borderColor: c.borda },
            ]}>
            <Texto peso="600" style={{ color: ativo ? c.sobreDestaque : c.textoSuave }}>
              {letra}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Horário 'HH:mm' com botões de mais/menos (minutos de 5 em 5). */
export function SeletorHorario({ valor, onChange }: { valor: string; onChange: (hhmm: string) => void }) {
  const [h, m] = valor.split(':').map(Number);
  const montar = (hh: number, mm: number) =>
    `${String(((hh % 24) + 24) % 24).padStart(2, '0')}:${String(((mm % 60) + 60) % 60).padStart(2, '0')}`;
  return (
    <View style={estilos.horario}>
      <Contador
        valor={String(h).padStart(2, '0')}
        rotulo="hora"
        onMenos={() => onChange(montar(h - 1, m))}
        onMais={() => onChange(montar(h + 1, m))}
      />
      <Texto variante="titulo">:</Texto>
      <Contador
        valor={String(m).padStart(2, '0')}
        rotulo="minuto"
        onMenos={() => onChange(montar(m - 5 < 0 ? h - 1 : h, m - 5))}
        onMais={() => onChange(montar(m + 5 >= 60 ? h + 1 : h, m + 5))}
      />
    </View>
  );
}

export function Contador({
  valor,
  rotulo,
  onMenos,
  onMais,
}: {
  valor: string;
  rotulo: string;
  onMenos: () => void;
  onMais: () => void;
}) {
  return (
    <View style={estilos.contador}>
      <BotaoIcone
        icone="minus.circle"
        rotulo={`Diminuir ${rotulo}`}
        onPress={() => {
          vibrar();
          onMenos();
        }}
      />
      <Texto variante="titulo" style={{ minWidth: 44, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {valor}
      </Texto>
      <BotaoIcone
        icone="plus.circle"
        rotulo={`Aumentar ${rotulo}`}
        onPress={() => {
          vibrar();
          onMais();
        }}
      />
    </View>
  );
}

/** Data marcada: "Sem data" + os próximos 21 dias. */
export function SeletorData({
  valor,
  hoje,
  onChange,
}: {
  valor: DiaISO | null;
  hoje: DiaISO;
  onChange: (dia: DiaISO | null) => void;
}) {
  const c = useCores();
  const opcoes: (DiaISO | null)[] = [null, ...Array.from({ length: 21 }, (_, i) => somarDias(hoje, i + 1))];
  if (valor && !opcoes.includes(valor)) opcoes.splice(1, 0, valor);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.datas}>
      {opcoes.map((d) => {
        const ativo = d === valor;
        const rotulo = d === null ? 'Sem data' : rotuloData(d, hoje);
        const sub = d === null ? 'aparece já' : `${DIAS_CURTOS[diaParaData(d).getDay()]}`;
        return (
          <Pressable
            key={d ?? 'nenhuma'}
            accessibilityRole="radio"
            accessibilityState={{ selected: ativo }}
            accessibilityLabel={rotulo}
            onPress={() => {
              vibrar();
              onChange(d);
            }}
            style={[
              estilos.data,
              { backgroundColor: ativo ? c.destaque : c.superficieAlta, borderColor: c.borda },
            ]}>
            <Texto variante="pequeno" peso="600" style={{ color: ativo ? c.sobreDestaque : c.texto }}>
              {rotulo}
            </Texto>
            <Texto variante="legenda" style={{ color: ativo ? c.sobreDestaque : c.textoSuave }}>
              {sub}
            </Texto>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  linhaDias: { flexDirection: 'row', gap: 6 },
  dia: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  horario: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espaco.s },
  contador: { flexDirection: 'row', alignItems: 'center', gap: espaco.xs },
  datas: { gap: espaco.s, paddingHorizontal: espaco.l },
  data: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: raio.m,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    minWidth: 76,
  },
});
