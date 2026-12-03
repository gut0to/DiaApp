import { NativeTabs } from 'expo-router/native-tabs';

import { useCores } from '@/theme';

export default function AbasLayout() {
  const c = useCores();
  return (
    <NativeTabs tintColor={c.texto}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Blocos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'square.stack', selected: 'square.stack.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="hoje">
        <NativeTabs.Trigger.Label>Hoje</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="historico">
        <NativeTabs.Trigger.Label>Histórico</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="clock.arrow.circlepath" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
