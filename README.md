<p align="center">
  <img src="./public/vexaboard-logo-horizontal.png" alt="VexaBoard" height="72" />
</p>

<h1 align="center">VexaBoard</h1>

<p align="center">
  <strong>Ferramenta local de estudos e criação de salas de aula interativas multiagente com IA.</strong><br/>
  Aplicação full-stack em Next.js 16 (App Router) com persistência em PostgreSQL local, interface em Português do Brasil e painel dedicado para seleção de modelos e chaves de API.
</p>

---

## Visão Geral

O **VexaBoard** reúne em um único espaço de estudos (**Painel de Estudos** e **Sala de Aula**) a criação assistida por agentes de IA, organização de materiais e execução interativa de aulas. Em vez de um chat comum, o sistema gera aulas estruturadas com múltiplos papéis (professor e alunos), slides visuais, fórmulas matemáticas, diagramas, quizzes, simulações interativas e narração em áudio sincronizada.

### Principais Recursos

- **Painel de Estudos (`/`):** barra lateral aberta com busca rápida (`Ctrl+K`), pastas de cursos, base de conhecimento (PDFs, documentos, imagens, áudio/vídeo) e histórico de sessões;
- **Modelos e APIs (`/workspace?view=models`):** tela dedicada para cadastrar chaves de API, testar conexão com provedores e definir o modelo usado em cada etapa (roteiro, slides, agente, voz/TTS, imagem e busca web);
- **Modo Estudo e Edição ao Vivo (`Learn | Edit`):** acompanhe a aula com narração e chat interativo ou edite slides visualmente em tempo real;
- **Interface em Português do Brasil (`pt-BR`):** textos, controles, avisos de voz e fluxos configurados por padrão em português, com suporte a tema claro e escuro.

---

## Pré-requisitos

Antes de começar, certifique-se de ter instalado na sua máquina:

1. **Node.js** `>= 22.19.0`
   - Confira com: `node -v`
2. **pnpm** (`10.x`)
   - Se não tiver instalado, ative pelo Corepack:
     ```bash
     corepack enable
     corepack prepare pnpm@10.28.0 --activate
     ```
   - Confira com: `pnpm -v`
3. **Docker** (com Docker Compose v2) para rodar o PostgreSQL local
   - Confira com: `docker --version` e `docker compose version`
4. **Pelo menos uma chave de API de IA**
   - Exemplo mais simples: **Google AI Studio** (`GOOGLE_API_KEY`), que cobre modelos de texto (Gemini), áudio/narração (Gemini TTS) e imagem (Nano Banana) com uma única chave.
   - Opcionalmente, **Tavily** (`TAVILY_API_KEY`) para pesquisa na web durante a criação das aulas, ou outros provedores como OpenAI, Anthropic, DeepSeek, OpenRouter e Ollama local.

---

## Passo a Passo para Rodar Localmente

### 1. Instale as dependências do projeto

Na raiz do repositório, execute:

```bash
pnpm install
```

> O script `postinstall` compila automaticamente os pacotes internos (`@openmaic/dsl`, `@openmaic/renderer`, `@openmaic/editor`, `@openmaic/generation`, `@openmaic/storage`, etc.) e sincroniza os assets necessários.

---

### 2. Verifique a porta do PostgreSQL (opcional)

Por padrão, o banco local sobe na porta **`5432`**. Se você já tiver outro PostgreSQL rodando na porta `5432`, crie um arquivo `.env` na raiz do projeto definindo uma porta livre (por exemplo `5433`):

```env
OPENMAIC_DB_PORT=5433
```

*(Se a porta `5432` estiver livre, você pode pular este passo ou usar `5432` normalmente.)*

---

### 3. Crie e configure o `.env.local`

Copie o arquivo de exemplo:

```bash
cp .env.example .env.local
```

Abra o `.env.local` e configure o banco local, o modo pessoal (sem tela de login/senha no `localhost`), o paralelismo de geração e suas chaves de API:

```env
# Conexão com o PostgreSQL local (use 5433 se definiu OPENMAIC_DB_PORT=5433 no .env)
DATABASE_URL=postgres://openmaic:openmaic-dev@127.0.0.1:5433/openmaic

# Modo local pessoal (acesso direto sem senha em localhost)
VEXABOARD_DEPLOYMENT_MODE=personal
OWNER_SINGLE_USER=true
NEXT_PUBLIC_WORKBENCH_ENABLED=true
OPENMAIC_AGENT_RUNTIME_ENABLED=true

# Desempenho na geração de cenas e áudios em paralelo
PARALLEL_SCENE_CONCURRENCY=3
OPENMAIC_AGENT_TTS_CONCURRENCY=4

# Chaves de API (preencha com as suas chaves reais)
GOOGLE_API_KEY=sua-chave-do-google-ai-studio
TAVILY_API_KEY=sua-chave-opcional-do-tavily
```

> **Atenção:** nunca envie o `.env.local` para repositórios públicos — ele está listado no `.gitignore`.

---

### 4. Configure os modelos em `openmaic.yml`

Se ainda não existir um `openmaic.yml` na raiz, crie a partir do exemplo:

```bash
cp openmaic.example.yml openmaic.yml
```

Configuração recomendada para uso rápido e estável com Google Gemini (com fallback automático caso um modelo sofra sobrecarga HTTP `503` e com `thinking` mínimo para evitar lentidão):

```yaml
providers:
  google:
    preset: google
    apiKey: ${GOOGLE_API_KEY}
    models:
      - gemini-3.8-flash
      - gemini-3.7-flash
      - gemini-3.6-flash
      - gemini-3.5-flash
      - gemini-3.5-flash-lite
      - gemini-3.1-pro-preview
      - gemini-3-flash-preview
      - gemini-2.5-flash
      - gemini-2.5-flash-lite
      - gemini-2.5-pro

  google-tts:
    preset: google-tts
    apiKey: ${GOOGLE_API_KEY}
    models: [gemini-3.8-flash-tts, gemini-3.8-flash-lite-tts]

  nano-banana:
    preset: nano-banana
    apiKey: ${GOOGLE_API_KEY}
    models: [gemini-nano-banana-2.1]

  tavily:
    preset: tavily
    apiKey: ${TAVILY_API_KEY}

slots:
  llm:
    model: google:gemini-3-flash-preview
    fallback: google:gemini-3.5-flash-lite
    thinking:
      mode: disabled

  course.outline:
    model: google:gemini-3-flash-preview
    fallback: google:gemini-3.5-flash-lite
    thinking:
      mode: disabled

  course.content:
    model: google:gemini-3-flash-preview
    fallback: google:gemini-3.5-flash-lite
    thinking:
      mode: disabled

  agent.title: google:gemini-3.5-flash-lite
  tts: google-tts:gemini-3.8-flash-lite-tts
  image: nano-banana:gemini-nano-banana-2.1
  webSearch: tavily
  video: null
```

> Alterações feitas em `openmaic.yml` são recarregadas automaticamente pelo servidor quando o arquivo é salvo. Você também pode ajustar modelos e adicionar outros provedores diretamente pela interface em **Modelos e APIs**.

---

### 5. Suba o banco de dados PostgreSQL local

Execute:

```bash
pnpm db:up
```

Aguarde o comando concluir com o container saudável (`healthy`). Os dados das suas aulas, materiais e configurações ficam salvos no volume Docker `openmaic-postgres` mesmo quando você desligar o computador.

Para verificar se o banco está no ar:

```bash
docker ps
```

---

### 6. Inicie o servidor de desenvolvimento

```bash
pnpm dev
```

Quando aparecer no terminal que o servidor está pronto, abra no navegador:

**[http://localhost:3000](http://localhost:3000)**

Para parar tudo quando terminar:
1. Pressione `Ctrl + C` no terminal onde o `pnpm dev` está rodando.
2. Opcionalmente, pare o container do banco com `pnpm db:down` (seus dados permanecem salvos).

---

## Comandos Úteis

| Comando | Descrição |
| --- | --- |
| `pnpm db:up` | Sobe o PostgreSQL local via Docker (`docker-compose.db.yml`) |
| `pnpm db:down` | Para o PostgreSQL local mantendo o volume de dados |
| `pnpm dev` | Sincroniza assets interativos e inicia o Next.js em modo dev |
| `pnpm build` | Compila a aplicação para produção |
| `pnpm start` | Inicia o servidor compilado (após `pnpm build`) |
| `pnpm test` | Executa a suíte de testes unitários com Vitest |
| `pnpm lint` | Roda a verificação de código com ESLint |
| `pnpm check` | Verifica formatação com Prettier |
| `pnpm format` | Formata o código com Prettier |
| `pnpm check:i18n-keys` | Valida consistência das chaves de tradução em `lib/i18n/` |
| `pnpm build:packages` | Recompila manualmente todos os pacotes internos em `packages/` |

---

## Solução de Problemas Comuns

### 1. Erro de porta `5432` já em uso ao rodar `pnpm db:up`
Outro PostgreSQL já está usando a porta `5432` na máquina.
- Defina `OPENMAIC_DB_PORT=5433` no arquivo `.env` na raiz.
- Atualize a `DATABASE_URL` no `.env.local` para usar `:5433`.
- Rode `pnpm db:up` novamente.

### 2. Erro `Failed after 3 attempts` / `503 high demand` ou demora excessiva ao gerar aula
Algum modelo de IA está sobrecarregado ou com raciocínio (*thinking*) longo ativado.
- Confira em `openmaic.yml` (ou na página **Modelos e APIs**) se o slot principal possui **modelo de fallback** configurado (ex.: `google:gemini-3.5-flash-lite`) e `thinking.mode: disabled`.
- Use o botão de teste de conexão em **Modelos e APIs** para verificar quais modelos estão respondendo rápido com a sua chave.

### 3. Erro de versão do Node ou pacotes internos desatualizados
- Confirme `node -v` (`>= 22.19.0`).
- Rode `pnpm install` ou `pnpm build:packages` novamente.

### 4. Cache corrompido do Next.js durante desenvolvimento
Se houver erros estranhos após trocar dependências ou arquivos de configuração:

```bash
rm -rf .next
pnpm dev
```

---

## Estrutura do Projeto

```text
VexaBoard/
├── app/                   # Páginas Next.js App Router e Route Handlers (/api/**)
├── components/            # Interface do Painel de Estudos, Sala de Aula, Editor e Modelos/APIs
├── lib/                   # Lógica de domínio, agentes, provedores de IA, i18n e persistência
├── packages/              # Pacotes internos do workspace (@openmaic/dsl, renderer, editor, etc.)
├── skills/                # Instruções internas usadas pelo agente na criação de aulas
├── scripts/               # Scripts de build e sincronização de assets locais
├── tests/                 # Testes automatizados (Vitest)
├── docker-compose.db.yml  # Configuração do PostgreSQL local em Docker
├── openmaic.yml           # Configuração de provedores, modelos, fallback e thinking
└── .env.local             # Variáveis de ambiente locais e chaves de API (não versionado)
```

---

## Licença

Distribuído sob a licença **MIT** — veja [LICENSE](./LICENSE).
Derivado do projeto open-source [OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) (Copyright © 2026 THU-MAIC).
