# Desenrola

App de celular (**iPhone e Android**) para render mais no dia de hoje.

Você organiza a vida em **blocos** (pastas) com **subtarefas**, na ordem de prioridade. Depois o app
mostra as subtarefas **uma por vez, como cards**, e você decide cada uma com um gesto. No fim, sobra só
o que realmente tem que sair hoje.

Tudo fica no aparelho (SQLite). Sem servidor, sem login, sem nuvem. Backup por arquivo JSON.

## A ideia

Gestão de tempo, aqui, é responder duas perguntas:

1. **O que fazer e o que não fazer** hoje (os gestos).
2. **O que fazer primeiro e o que fazer depois** (a ordem dos blocos e das subtarefas).

Regra de ouro: **sem burocracia**. Definiu no bloco → apareceu no card → resolveu → histórico.

## Telas

| Tela | O que tem |
|---|---|
| **Blocos** (início) | Grade com os blocos (segure e arraste para reordenar), o card **Dinâmico** para começar ou continuar os cards e a frase do dia |
| **Dinâmico** | O que você jogou para cima nos cards: tem que sair hoje. Toque para marcar como feito, toque de novo para desfazer |
| **Histórico** | O que foi decidido em cada dia, com contagem simples |
| **Cards** | Tela cheia, um card por vez, com desfazer/refazer |
| **Bloco** | Subtarefas (criar, editar, apagar deslizando, arrastar pela alça ≡), ícone e cor, dias da semana |
| **Configurações** | Horários dos avisos, palavras novas por dia, backup |

## Gestos nos cards

### Tarefas

| Gesto | O que acontece |
|---|---|
| ⬆️ cima | Vai para a lista **Dinâmico** (tem que sair hoje) |
| ⬅️ esquerda | **Adiar 2 h**: volta no topo da fila e avisa com uma notificação |
| ➡️ direita | **Feito**: vai para o histórico (rotina volta amanhã; pontual sai de vez) |
| ⬇️ baixo | **Editar** o card (texto, bloco, rotina, data); ele volta para a fila |
| Botão **Não hoje** | Sai de hoje e volta amanhã, no fim do bloco |
| Botão **Pular bloco hoje** | O bloco inteiro sai de hoje e volta amanhã na posição normal (desfaz pelo menu do bloco) |
| Botão **Próximo bloco** | Passa para o próximo bloco só nesta sessão de cards |

### Palavras (bloco de aprendizado)

Repetição espaçada: quanto mais fácil, mais tempo até a palavra voltar.

| Gesto | Resposta | Quando volta |
|---|---|---|
| ➡️ direita | **Fácil** | intervalo × 2,5 (mínimo 4 dias) |
| ⬆️ cima | **Médio** | intervalo × 1,5 (mínimo 2 dias) |
| ⬅️ esquerda | **Difícil** | amanhã |
| ⬇️ baixo | Editar | volta para a fila |
| Botão **Pular hoje** | — | amanhã |

Toque no card para ver o significado e o exemplo. Por dia entram **todas as revisões vencidas** e até
**5 palavras novas** (configurável). Há um preset de palavras em português para importar.

Todo gesto também tem um botão embaixo do card (acessibilidade).

## Tipos de bloco

- **Tarefas**: subtarefas de **rotina** (voltam todo dia) ou **pontuais** (saem depois de resolvidas).
  Uma pontual pode ter uma data para aparecer só a partir dela (chave "Marcar data", desligada por padrão).
- **Palavras (aprendizado)**: palavra, significado e exemplo, com repetição espaçada.
- **Frases**: frases curtas que te animam. Uma por dia aparece no topo do início, dos cards e do Dinâmico.
  Nunca vira card.

Cada bloco pode ficar ativo só em alguns dias da semana (chave "Escolher dias", desligada = todo dia).

### Blocos que já vêm prontos

Na primeira abertura o app cria: **Rotina** (subtarefas novas já nascem como rotina), **Rota**,
**Frases** (com 30 frases), **Agenda** (data ligada por padrão), **BIGDEAL**, **Junior**, **Duda**,
**Kelly**, **Projetos**, **Casa**, **Financeiro** e **Aprendizado**. Dá para renomear, apagar ou criar
outros. Apagar um não o recria.

## O dia

- O dia do app **vira às 03:00** (02:59 ainda é ontem).
- Na virada, o que ficou pendente volta: rotinas como rotina, o resto como "sobrou de ontem".
- A fila de cards segue a ordem dos blocos; dentro do bloco: rotina → sobras → pontuais → "não hoje" de ontem.
  Adiados que venceram passam na frente. Palavras vêm sempre no fim.

## Notificações (locais)

- **Bom dia** no horário de acordar.
- **Voltou** quando um card adiado volta.
- **Fim da tarde** se ainda sobrou algo no Dinâmico.

Sem permissão, o app funciona igual, só sem avisos. No Android os avisos usam o canal "Lembretes".

## Backup

Em Configurações → Backup: **exportar** gera um JSON e abre o compartilhamento do celular (Arquivos,
Google Drive, AirDrop, e-mail…). **Importar** substitui tudo pelo conteúdo do arquivo. Backups de
versões anteriores do app continuam sendo aceitos.

## Rodar no celular (Expo Go)

Funciona em **iPhone** e **Android**, sem conta de desenvolvedor e sem build nativo.

1. Instale o **Expo Go** no celular (App Store ou Google Play). Ele precisa estar na versão mais recente.
2. No computador, com Node.js instalado:

   ```bash
   npm install
   npx expo start
   ```

3. Abra o QR code que aparece no terminal:
   - **iPhone**: aponte a câmera do celular para o QR code.
   - **Android**: abra o Expo Go e toque em **Scan QR code**.
4. Celular e computador precisam estar na mesma rede Wi-Fi. Se não conectar (rede diferente, firewall,
   rede corporativa), use o túnel:

   ```bash
   npx expo start --tunnel
   ```

Para atualizar depois de mudar o código, salve o arquivo (recarrega sozinho) ou agite o celular e toque
em **Reload**.

## Comandos

```bash
npm start              # servidor de desenvolvimento (npx expo start)
npm run start:tunnel   # servidor com túnel
npm run android        # abre direto num Android/emulador conectado
npm run ios            # abre direto num simulador iOS (só no Mac)
npm run typecheck      # TypeScript (tsc --noEmit)
npm run lint           # lint (expo lint)
npm test               # testes do domínio (jest)
npx expo-doctor        # diagnóstico de versões do Expo
npx expo install <pkg> # instalar pacote na versão compatível com o SDK
```

## Stack

- **Expo SDK 58** (managed) + **React Native 0.88** + **React 19**, **TypeScript strict**
- **Expo Router** (rotas em `src/app/`)
- **react-native-gesture-handler 3** + **react-native-reanimated 4** (gestos e animações)
- **expo-sqlite** (dados locais, schema versionado com migrações)
- **zustand** (estado da interface)
- **expo-notifications** (notificações locais)
- **expo-file-system**, **expo-sharing**, **expo-document-picker** (backup)
- **expo-haptics**, **expo-symbols** (SF Symbols no iOS, Material Symbols no Android)
- **jest** (`jest-expo`) para a camada de domínio

Tema claro e escuro segue o sistema do celular.

## Estrutura

```
src/
  app/            # telas (Expo Router): abas, bloco, subtarefa, cards, config, onboarding
  domain/         # regras de negócio puras, sem React e sem relógio: recebem "agora" por parâmetro
    __tests__/    # testes de virada do dia, fila, gestos, desfazer, palavras, backup…
  data/           # SQLite, migrações, repositórios e backup
  state/          # stores zustand (chamam domain + data)
  notifications/  # agendar e cancelar notificações locais
  components/     # cards deslizáveis, listas arrastáveis, diálogos, teclado, UI
  presets/        # preset de palavras em português
  theme/          # cores, espaçamentos, ícones (SF Symbols ↔ Material)
```

A regra mais importante da arquitetura: toda regra de negócio fica em `src/domain/` como função pura
que recebe o estado e o `agora` e devolve o estado novo. Assim a virada do dia, a fila e os gestos são
testados sem celular.

## Fluxo de git

- `main`: versão estável. `develop`: trabalho do dia a dia.
- Commits em inglês, no padrão [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat:`, `fix:`, `refactor:`, `test:`, `style:`…).
- Mudanças entram na `main` por pull request a partir da `develop`.
