<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/vexaboard-logo-horizontal-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./public/vexaboard-logo-horizontal.png" />
    <img src="./public/vexaboard-logo-horizontal.png" alt="VexaBoard" height="72" />
  </picture>
</p>

<h1 align="center">VexaBoard</h1>

<p align="center">
  <strong>Plataforma full-stack de estudos e criação de salas de aula interativas multiagente com IA.</strong><br/>
  Desenvolvida com Next.js 16 (App Router), React 19, TypeScript, Vercel AI SDK 6 e PostgreSQL 16 — com interface padrão em Português do Brasil (<code>pt-BR</code>), suporte a 12 idiomas e painel dedicado para modelos, chaves de API e provedores.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.3.3-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16.3.3" />
  <img src="https://img.shields.io/badge/React-19.2.3-61DAFB?logo=react&logoColor=black" alt="React 19.2.3" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D22.19.0-339933?logo=nodedotjs&logoColor=white" alt="Node.js >= 22.19.0" />
  <img src="https://img.shields.io/badge/pnpm-10.28.0-F69220?logo=pnpm&logoColor=white" alt="pnpm 10.28.0" />
  <img src="https://img.shields.io/badge/License-MIT-green" alt="Licença MIT" />
</p>

<p align="center">
  <a href="#visão-geral">Visão Geral</a> •
  <a href="#principais-funcionalidades">Funcionalidades</a> •
  <a href="#stack-tecnológica">Stack</a> •
  <a href="#arquitetura">Arquitetura</a> •
  <a href="#provedores-de-ia-e-slots">Provedores</a> •
  <a href="#como-rodar-localmente">Instalação</a> •
  <a href="#comandos-úteis">Comandos</a> •
  <a href="#estrutura-do-projeto">Estrutura</a>
</p>

---

## Visão Geral

O **VexaBoard** reúne em um único ambiente (**Painel de Estudos** e **Sala de Aula**) a criação assistida por agentes de IA, organização de materiais (RAG/base de conhecimento) e execução interativa de aulas.

Em vez de um chat linear comum, o sistema gera cursos e cenas estruturadas com **múltiplos papéis** (professor e alunos), slides visuais editáveis, fórmulas matemáticas, diagramas, gráficos, elementos 3D, quizzes, atividades baseadas em projetos (**PBL**), simulações interativas e narração em áudio sincronizada.

---

## Principais Funcionalidades

- **Painel de Estudos (`/`):** navegação lateral com busca rápida (`Ctrl+K`), pastas de cursos, biblioteca de materiais (PDFs, documentos, imagens, áudio/vídeo) e histórico de sessões.
- **Sala de Aula Interativa (`/classroom/[id]`):** execução síncrona de cenas com múltiplos agentes, quadro branco interativo, quizzes com correção por IA, widgets interativos e narração em áudio (TTS).
- **Modo Estudo e Edição ao Vivo (`Learn | Edit`):** acompanhe a aula em tempo real ou altere slides, textos, fórmulas e layouts diretamente no editor visual (baseado em ProseMirror e `@openmaic/editor`).
- **Aprendizagem Baseada em Projetos (PBL):** workspaces dedicados (`/pbl-v3`, `/project-workspace/[workspaceId]`) e skills pedagógicas especializadas (`skills/pbl/`).
- **Sandbox de Código e Terminal (`/sandbox-lab`):** ambiente isolado opcional via **E2B** / **E2B Desktop**, com **Monaco Editor** e **XTerm.js** integrados.
- **Central de Modelos e APIs (`/workspace?view=models`):** cadastro e criptografia de chaves de API por instância/conta (`OPENMAIC_SECRET_KEY`), teste de conexão com provedores, atribuição granular por *slot*, suporte a *fallback* automático e configuração de *thinking*.
- **Importação e Exportação Completa:**
  - **Importação:** `.pptx` (`@openmaic/importer` + `pptxtojson`), PDFs (`unpdf`, MinerU, DeepSeek OCR, AliDocMind, MiniCPM-OCR) e páginas web (`@mozilla/readability` + Turndown).
  - **Exportação:** PowerPoint (`.pptx` via `pptxgenjs` com conversão MathML → OMML), **HTML standalone** autocontido (player offline), **pacote de sala de aula (`.zip`)** com mídias/áudios, **roteiro de narração** (`.md` ou `.docx`) e **vídeo** (`/api/export-video`, via Hyperframes + GSAP).
- **Skills Pedagógicas e de Agentes (`skills/`):** biblioteca extensível de instruções em `SKILL.md` (planejamento curricular, Feynman, aprendizagem em espiral, *predict-observe-explain*, ZDP, UbD, clonagem de estilo, importação de PPTX, etc.).
- **Internacionalização e Temas:** interface padrão em **Português do Brasil (`pt-BR`)**, suporte a **12 idiomas** e alternância entre tema claro e escuro.
- **Backup e Restauração:** scripts dedicados (`scripts/backup-vexaboard.sh` e `scripts/restore-vexaboard.sh`) para banco PostgreSQL e diretório `data/` com verificação de integridade SHA-256.

---

## Stack Tecnológica

### Core & Frontend

| Camada | Tecnologias |
| --- | --- |
| **Framework** | [Next.js 16.3.3](https://nextjs.org/) (App Router, `output: 'standalone'`), [React 19.2.3](https://react.dev/) |
| **Linguagem & Runtime** | TypeScript `5`, Node.js `>= 22.19.0`, pnpm `10.28.0` (monorepo workspace) |
| **Estilização & UI** | Tailwind CSS `4`, shadcn/ui (`radix-vega`), Radix UI, Base UI (`@base-ui/react`), `tw-animate-css`, `animate.css`, `next-themes` |
| **Ícones & Tipografia** | Lucide React, Geist e `@fontsource` (Inter, JetBrains Mono, Literata, Merriweather, Montserrat, Open Sans, Roboto, Source Sans 3, Source Serif 4, Noto Sans KR/SC) |
| **Interações & Layout** | Motion `12`, `cmdk`, `sonner`, `embla-carousel-react`, `react-resizable-panels`, `react-colorful` |
| **Estado & Storage Client** | Zustand `5`, Immer `11`, Dexie `4` (IndexedDB), `use-stick-to-bottom`, `mitt` |
| **Validação & Schemas** | Zod `4`, TypeBox `1` |
| **i18n** | `i18next` `26`, `react-i18next` `17`, `i18next-resources-to-backend` |

### IA, Agentes & Orquestração

| Camada | Tecnologias |
| --- | --- |
| **SDKs de IA** | Vercel AI SDK `6` (`ai`, `@ai-sdk/react`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@ai-sdk/azure`, `@ai-sdk/amazon-bedrock`), OpenAI SDK `4` |
| **Runtime de Agentes** | `@earendil-works/pi-agent-core`, `@earendil-works/pi-ai`, `@copilotkit/runtime` & `@copilotkit/backend` |
| **Protocolos & Utilitários** | Model Context Protocol (`@modelcontextprotocol/sdk`), `tokenlens`, `jsonrepair`, `partial-json` |

### Backend, Dados, Autenticação & Segurança

| Camada | Tecnologias |
| --- | --- |
| **Banco de Dados** | PostgreSQL `16` (Docker Compose em dev, driver `pg`), `@electric-sql/pglite` (testes/dev) |
| **Armazenamento de Assets** | Disco local (`data/`) ou object storage compatível com S3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) |
| **Autenticação & Modos** | Modos `personal`, `public` (OIDC multi-conta via `jose`), `shared-team` (`ACCESS_CODE`) e `anonymous-dev` |
| **Segurança** | Criptografia de chaves de API por instância (`OPENMAIC_SECRET_KEY`), rate limits e cotas por usuário, `sanitize-html`, `tldts`, `ipaddr.js` |

### Conteúdo Rico, Editor, Visualização & Sandbox

| Camada | Tecnologias |
| --- | --- |
| **Editor de Slides & Texto** | ProseMirror (`state`, `view`, `model`, `commands`, `history`, `inputrules`, `keymap`, `schema-*`), React Flow (`@xyflow/react`) |
| **Fórmulas & Markdown** | KaTeX `0.16`, Temml, Streamdown `2` (`@streamdown/code`, `@streamdown/math`), `unified`, `remark-gfm`, `remark-parse`, `remark-cjk-friendly`, `micromark-extension-math` |
| **Gráficos, Diagramas & 3D** | ECharts `6`, Chart.js `4`, Mermaid `11`, Three.js `0.160` |
| **Código & Sandbox** | Monaco Editor `0.55` (`@monaco-editor/react`), XTerm.js `5` (`@xterm/xterm`, `@xterm/addon-fit`), E2B `2.31` & `@e2b/desktop`, Shiki `3`, Acorn, esbuild |

### Processamento de Documentos & Exportação

| Camada | Tecnologias |
| --- | --- |
| **PDF, OCR & Imagens** | `unpdf`, `pdf-lib`, `@napi-rs/canvas`, `sharp`, AliDocMind (`@alicloud/docmind-api20220711`) |
| **Extração Web / HTML** | `@mozilla/readability`, `turndown`, `@joplin/turndown-plugin-gfm`, `linkedom`, `parse5`, `htmlparser2` |
| **Import / Export** | `pptxtojson`, `pptxgenjs` (workspace), `mathml2omml` (workspace), `docx`, `jszip`, `file-saver`, `uqr` (QR Code), `hyperframes` + `gsap` (vídeo) |

### Testes, Qualidade & Build

| Ferramenta | Uso |
| --- | --- |
| **Vitest `4`** | Testes unitários e de contrato (`1.344` arquivos em `tests/`), com `fake-indexeddb` e `@electric-sql/pglite` |
| **Playwright `1.61`** | Testes ponta a ponta (`50` arquivos em `e2e/tests/`) |
| **ESLint `9` & Prettier `3`** | Lint (`eslint-config-next`) e formatação |
| **Rollup `4`, esbuild & `tsx`** | Empacotamento de pacotes internos, player standalone e runners de avaliação |

---

## Arquitetura

O repositório é organizado como um **monorepo pnpm** em torno da aplicação Next.js e de pacotes internos reutilizáveis (`packages/`).

```mermaid
flowchart TB
  subgraph Client["Navegador (React 19 + Next.js App Router)"]
    UI["Painel de Estudos · Sala de Aula · Editor · PBL · Sandbox"]
    State["Zustand · Immer · Dexie (IndexedDB)"]
  end

  subgraph Server["Next.js Server & Route Handlers (/api/**)"]
    API["APIs de Geração · Agentes · Materiais · Auth · Export"]
    Slots["Resolução de Slots e Provedores (openmaic.yml / BYOK)"]
    Skills["Skills Pedagógicas (skills/)"]
  end

  subgraph Packages["Pacotes Internos (packages/)"]
    Core["@openmaic/dsl · geometry · generation · storage"]
    MediaPkg["@openmaic/renderer · editor · importer"]
    ExportPkg["mathml2omml · pptxgenjs"]
  end

  subgraph Infra["Persistência & Serviços Externos"]
    PG[("PostgreSQL 16")]
    Files[("data/ ou S3")]
    AI["LLMs · TTS · ASR · Imagem · Vídeo · Web Search · OCR"]
    E2B["Sandbox E2B (opcional)"]
  end

  UI <--> State
  UI <--> API
  API --> Slots
  API --> Skills
  API --> Core
  UI --> MediaPkg
  UI --> ExportPkg
  API --> PG
  API --> Files
  Slots --> AI
  API -.-> E2B
```

### Pacotes Internos do Workspace

| Pacote | Versão | Função |
| --- | --- | --- |
| `@openmaic/dsl` | `0.13.1` | Contrato puro da DSL de slides (tipos, JSON Schema, validadores e migrações) |
| `@openmaic/geometry` | `0.1.0` | Validação geométrica de caminhos e formas SVG |
| `@openmaic/generation` | `0.3.37` | Contratos do pipeline de geração e assets de prompt empacotados |
| `@openmaic/storage` | `0.39.5` | Camada plugável de persistência (documento, runtime, KV e assets) |
| `@openmaic/importer` | `0.3.1` | Parser de apresentações `.pptx` para a DSL interna |
| `@openmaic/renderer` | `0.2.6` | Componente React para renderização de slides em JSON |
| `@openmaic/editor` | `0.0.14` | Núcleo e interface componível de edição visual de slides |
| `mathml2omml` | `0.5.0` | Conversor de MathML para OMML (fórmulas nativas no PowerPoint) |
| `pptxgenjs` | `4.0.1` | Geração de arquivos PowerPoint (`.pptx`) |

---

## Principais Rotas da Aplicação

| Rota | Descrição |
| --- | --- |
| `/` | Painel de Estudos (página inicial / workbench) |
| `/workspace` | Espaço de trabalho e configurações (`/workspace?view=models` para Modelos e APIs) |
| `/workbench/new` | Criação de nova sessão ou curso assistido por IA |
| `/classroom/[id]` | Sala de Aula interativa (`Learn \| Edit`) |
| `/project-workspace/[workspaceId]` | Workspace de projetos PBL |
| `/pbl-v3` | Fluxo PBL v3 |
| `/sandbox-lab` | Laboratório de execução em sandbox (E2B + Monaco + XTerm) |
| `/generation-preview` | Pré-visualização de geração de conteúdo |
| `/eval/whiteboard` | Ambiente de avaliação de layout de quadro branco |

Os Route Handlers ficam em `app/api/`, cobrindo mais de 30 grupos de endpoints (incluindo `generate`, `generate-classroom`, `generation-runs`, `agent`, `agents`, `chat`, `classroom-media`, `materials`, `folders`, `parse-pdf`, `pbl`, `quiz-grade`, `sandbox`, `export-video`, `model-config`, `persistence`, `auth`, `skills`, `transcription`, `usage`, `health` e rotas `verify-*` para validação de provedores).

---

## Provedores de IA e Slots

A configuração de IA usa um modelo de **capacidades e slots hierárquicos** (`lib/config/model-slots.ts`), permitindo usar um modelo padrão em `llm` e especializar apenas as etapas desejadas:

- **Slots de Chat/LLM** (herdam de `llm`): `material.chapters`, `course.research`, `course.outline`, `course.agents`, `course.content` (`course.content.slide`, `course.content.quiz`, `course.content.interactive`, `course.content.pbl`), `course.actions`, `classroom`, `agent` *(exige tool calling)* e `agent.title`.
- **Slots de Mídia e Ferramentas**: `tts`, `asr`, `image`, `video`, `webSearch`, `webFetch` e `document`.

### Provedores Suportados

| Categoria | Provedores |
| --- | --- |
| **LLM** | Google Gemini, OpenAI, Azure OpenAI, Anthropic, DeepSeek, Qwen, Kimi (Moonshot), MiniMax, GLM (Zhipu), SiliconFlow, Doubao, OpenRouter, Grok (xAI), Tencent, Xiaomi, TokenDance, AtlasCloud, **Ollama** (local) e qualquer API compatível com OpenAI |
| **TTS (Voz)** | Google Gemini TTS, OpenAI, Azure, ElevenLabs, GLM, Qwen, Doubao, MiniMax, Xiaomi, DeepSeek |
| **ASR (Transcrição)** | OpenAI, Qwen, Azure, Xiaomi, DeepSeek |
| **Imagem** | Nano Banana (Google), OpenAI, Seedream, Qwen Image, MiniMax, Grok, GLM (CogView), OpenRouter e **ComfyUI** (`public/comfyui-workflow.json`) |
| **Vídeo** | Seedance, Kling, Sora, MiniMax, Grok, HappyHorse, OpenRouter |
| **PDF / OCR** | `unpdf` (local), MinerU, DeepSeek OCR, AliDocMind, MiniCPM-OCR |
| **Busca Web** | Tavily, Exa, Firecrawl, Bocha, Brave, Baidu, SearXNG, MiniMax Search, Doubao Search, Claude Web Search |

> **Observação:** o provedor de vídeo `veo` foi aposentado e não é mais suportado nesta versão.

---

## Modos de Implantação

Controlados por `VEXABOARD_DEPLOYMENT_MODE` no ambiente (`.env.local`):

| Modo | Descrição |
| --- | --- |
| `personal` | Uso local/self-hosted de proprietário único (com `OWNER_SINGLE_USER=true`, sem tela de login em `localhost`). |
| `public` | Portal multi-conta com autenticação **OIDC** (`OIDC_ISSUER_URL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_SESSION_SECRET`), cotas e *rate limits* por usuário e guarda-corpo BYOK (`VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC=false` por padrão). |
| `shared-team` | Biblioteca compartilhada para equipe (requer `PERSISTENCE_SHARED_OWNER_ID` + `ACCESS_CODE`). |
| `anonymous-dev` | Apenas para desenvolvimento local (recusado em servidores de produção expostos em rede). |

---

## Idiomas Suportados

Configurados em `lib/i18n/locales.ts`:

`pt-BR` (padrão) • `en-US` • `es-MX` • `fr-FR` • `de-DE` • `ru-RU` • `ar-SA` • `zh-CN` • `zh-TW` • `ja-JP` • `ko-KR` • `vi-VN`

---

## Pré-requisitos

Antes de começar, certifique-se de ter instalado:

1. **Node.js** `>= 22.19.0` (`node -v`)
2. **pnpm** `10.x` (`pnpm -v`) — se precisar ativar via Corepack:
   ```bash
   corepack enable
   corepack prepare pnpm@10.28.0 --activate
   ```
3. **Docker** com Docker Compose v2 (`docker --version` e `docker compose version`) para o PostgreSQL 16 local
4. **Pelo menos uma chave de API de IA**
   - Opção mais simples: **Google AI Studio** (`GOOGLE_API_KEY`), que cobre texto (Gemini), voz/narração (Gemini TTS) e imagem (Nano Banana) com uma única chave.
   - Opcionalmente: **Tavily** (`TAVILY_API_KEY`) para pesquisa web durante a criação de aulas, ou provedores como OpenAI, Anthropic, DeepSeek, OpenRouter e Ollama local.

---

## Como Rodar Localmente

### 1. Instale as dependências

```bash
pnpm install
```

> O script `postinstall` compila automaticamente os pacotes internos (`@openmaic/dsl`, `geometry`, `generation`, `storage`, `importer`, `renderer`, `editor`, `mathml2omml` e `pptxgenjs`) e sincroniza os assets do player interativo e do Monaco Editor.

### 2. Ajuste a porta do PostgreSQL (opcional)

Por padrão, o container sobe em `127.0.0.1:5432`. Se a porta `5432` já estiver ocupada na sua máquina, crie um arquivo `.env` na raiz:

```env
OPENMAIC_DB_PORT=5433
```

### 3. Configure o `.env.local`

```bash
cp .env.example .env.local
```

Exemplo mínimo para uso pessoal local:

```env
# PostgreSQL local (use :5433 se definiu OPENMAIC_DB_PORT=5433 no .env)
DATABASE_URL=postgres://openmaic:openmaic-dev@127.0.0.1:5433/openmaic

# Modo pessoal (acesso direto em localhost sem login)
VEXABOARD_DEPLOYMENT_MODE=personal
OWNER_SINGLE_USER=true
NEXT_PUBLIC_WORKBENCH_ENABLED=true
OPENMAIC_AGENT_RUNTIME_ENABLED=true

# Paralelismo na geração de cenas e áudios
PARALLEL_SCENE_CONCURRENCY=3
OPENMAIC_AGENT_TTS_CONCURRENCY=4

# Chaves de API (preencha com suas chaves reais)
GOOGLE_API_KEY=sua-chave-do-google-ai-studio
TAVILY_API_KEY=sua-chave-opcional-do-tavily
```

> **Segurança:** nunca faça commit do `.env.local` (já incluído no `.gitignore`). Guarde também o segredo `OPENMAIC_SECRET_KEY` (ou o arquivo gerado automaticamente em `data/instance-secret.key`) junto com o backup do banco, pois ele criptografa as chaves salvas pela interface.

### 4. Configure os modelos em `openmaic.yml`

```bash
cp openmaic.example.yml openmaic.yml
```

Configuração recomendada com Google Gemini, fallback automático para erros HTTP `503` e `thinking` desativado para respostas mais rápidas:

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

> As alterações em `openmaic.yml` são recarregadas automaticamente no modo de desenvolvimento (em produção, reinicie o servidor). Você também pode gerenciar provedores e modelos pela interface em **Modelos e APIs** (`/workspace?view=models`).

### 5. Suba o PostgreSQL local

```bash
pnpm db:up
```

Os dados ficam persistidos no volume Docker `openmaic-postgres` mesmo após parar o container ou reiniciar o computador. Para confirmar o status: `docker ps`.

### 6. Inicie a aplicação

```bash
pnpm dev
```

Acesse **[http://localhost:3000](http://localhost:3000)**.

Para encerrar: pressione `Ctrl + C` no terminal do `pnpm dev` e, se desejar, rode `pnpm db:down` (seus dados permanecem salvos).

---

## Backup e Restauração

O projeto inclui scripts shell para backup completo do PostgreSQL e do diretório `data/` com verificação por SHA-256:

```bash
# Backup
DATABASE_URL=postgres://openmaic:openmaic-dev@127.0.0.1:5433/openmaic \
  ./scripts/backup-vexaboard.sh --output-dir ./backups/2026-12-22 --data-dir ./data

# Restauração (exige --confirm)
DATABASE_URL=postgres://openmaic:openmaic-dev@127.0.0.1:5433/openmaic \
  ./scripts/restore-vexaboard.sh --input-dir ./backups/2026-12-22 --data-dir ./data --confirm
```

---

## Comandos Úteis

### Banco de Dados & Execução

| Comando | Descrição |
| --- | --- |
| `pnpm db:up` | Sobe o PostgreSQL 16 local via Docker (`docker-compose.db.yml`) |
| `pnpm db:down` | Para o PostgreSQL local mantendo o volume `openmaic-postgres` |
| `pnpm dev` | Sincroniza assets, gera o player standalone e inicia o Next.js em dev |
| `pnpm build` | Executa checagens/builds de assets e compila a aplicação para produção |
| `pnpm start` | Inicia o servidor compilado (após `pnpm build`) |
| `pnpm build:packages` | Recompila todos os pacotes internos em `packages/` |
| `pnpm build:standalone-player` | Gera o bundle do player HTML standalone |
| `pnpm sandbox:preview` | Inicia o gateway local de preview de sandbox |

### Testes, Lint & Verificações

| Comando | Descrição |
| --- | --- |
| `pnpm test` | Executa a suíte unitária com Vitest (`tests/`) |
| `pnpm test:e2e` | Executa os testes ponta a ponta com Playwright (`e2e/tests/`) |
| `pnpm test:e2e:ui` | Abre a interface interativa do Playwright |
| `pnpm lint` | Executa verificação de código com ESLint |
| `pnpm check` | Verifica formatação com Prettier |
| `pnpm format` | Formata o código com Prettier |
| `pnpm check:i18n-keys` | Valida consistência das chaves de tradução em `lib/i18n/` |
| `pnpm check:node-engine` | Verifica o contrato de versão do Node.js |
| `pnpm check:package-versions` | Verifica bumps de versão nos pacotes internos |
| `pnpm test:package-tarballs` | Executa smoke test de empacotamento dos pacotes internos |

### Avaliações (Evals)

| Comando | Descrição |
| --- | --- |
| `pnpm eval:pbl-v2-planner` | Executa avaliação do planejador PBL v2 |
| `pnpm eval:whiteboard` | Avalia o layout do quadro branco |
| `pnpm eval:outline-language` | Avalia a geração de estrutura/idioma de cursos |
| `pnpm eval:orchestration:answering` | Avalia a orquestração de respostas em sala |
| `pnpm eval:orchestration:answer-content` | Avalia o conteúdo das respostas orquestradas |

---

## Solução de Problemas Comuns

### 1. Porta `5432` já em uso ao rodar `pnpm db:up`
- Defina `OPENMAIC_DB_PORT=5433` no `.env` na raiz do projeto.
- Atualize `DATABASE_URL` no `.env.local` para usar `:5433`.
- Execute `pnpm db:up` novamente.

### 2. Erro `Failed after 3 attempts` / `503 high demand` ou geração lenta
- Confira em `openmaic.yml` (ou em **Modelos e APIs**) se o slot principal possui `fallback` configurado (ex.: `google:gemini-3.5-flash-lite`) e `thinking.mode: disabled`.
- Use o teste de conexão na tela **Modelos e APIs** para verificar quais modelos estão respondendo rápido com a sua chave.

### 3. Erro de versão do Node ou pacotes internos desatualizados
- Confirme `node -v` (`>= 22.19.0`).
- Rode `pnpm install` ou `pnpm build:packages` novamente.

### 4. Cache corrompido do Next.js durante desenvolvimento
No **Linux/macOS/Git Bash**:
```bash
rm -rf .next && pnpm dev
```
No **Windows (PowerShell)**:
```powershell
Remove-Item -Recurse -Force .next; pnpm dev
```

---

## Estrutura do Projeto

```text
VexaBoard/
├── app/                   # Páginas Next.js App Router e Route Handlers (/api/**)
├── components/            # UI do Painel de Estudos, Sala de Aula, Editor, PBL, Sandbox e Modelos
├── configs/               # Constantes de tema, fontes, atalhos, gráficos, formas e storage
├── e2e/                   # Testes end-to-end (Playwright)
├── lib/                   # Domínio: agentes, IA, exportação, i18n, mídia, PBL, RAG, sandbox e persistência
├── packages/              # Pacotes internos (@openmaic/*, mathml2omml, pptxgenjs)
├── public/                # Logos (claro/escuro), avatares, curso-guia, workflow ComfyUI e assets vendor
├── scripts/               # Build de pacotes, assets, backup/restore, checks e gateway de sandbox
├── skills/                # Skills pedagógicas e de runtime (agent-runtime, classroom, openmaic, pbl)
├── tests/                 # Suíte de testes unitários e de contrato (Vitest)
├── types/                 # Declarações de tipos globais (Web Speech, extração web)
├── docker-compose.db.yml  # PostgreSQL 16 local em Docker
├── next.config.ts         # Configuração standalone, headers e tracing de binários nativos
├── openmaic.example.yml   # Modelo de configuração de provedores, slots, fallbacks e sandbox
├── .env.example           # Referência completa de variáveis de ambiente
└── .env.local             # Configuração local e chaves de API (não versionado)
```

---

## Licença

Distribuído sob a licença **MIT** — veja [LICENSE](./LICENSE).
Derivado do projeto open-source [OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) (Copyright © 2026 THU-MAIC).
