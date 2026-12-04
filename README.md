# Desenrola

App de iPhone para render mais no dia de hoje: suas tarefas aparecem uma por vez, em cards,
e você decide cada uma com um gesto (⬆️ Hoje · ⬅️ adiar 2 h · ➡️ feito · ⬇️ não hoje).

Tudo fica no aparelho (SQLite). Sem servidor, sem login. Backup por arquivo JSON.

## Rodar no iPhone (Expo Go)

1. Instale o **Expo Go** pela App Store.
2. No computador: `npm install` e depois `npx expo start`.
3. Aponte a câmera do iPhone para o QR code.
   Se o iPhone não achar o computador (rede/firewall), use `npx expo start --tunnel`.

## Comandos

```bash
npx expo start         # servidor de desenvolvimento
npx tsc --noEmit       # typecheck
npx expo lint          # lint
npx jest               # testes do domínio
```

## Estrutura

- `src/domain/`: regras de negócio puras (virada do dia às 03:00, fila, gestos, desfazer), com testes.
- `src/data/`: SQLite, migrações, repositórios e backup.
- `src/state/`: stores zustand.
- `src/notifications/`: notificações locais.
- `src/components/`, `src/app/`: interface (Expo Router).
