<p align="center">
  <img src="./public/vexaboard-logo-horizontal.png" alt="VexaBoard" height="72" />
</p>

<h1 align="center">VexaBoard</h1>

<p align="center">
  <strong>Portal web para criação, edição e condução de salas de aula interativas multiagente com IA.</strong><br/>
  Arquitetura full-stack em Next.js 16 (App Router), runtime assíncrono durável em PostgreSQL, autenticação OIDC e criptografia BYOK por conta.
</p>

---

## Visão Geral

O **VexaBoard** unifica em um único ambiente (**Agent Workbench**) a autoria assistida por agentes de IA e a execução interativa de salas de aula. Em vez de um chat genérico de turno único, o sistema orquestra múltiplos papéis (professor assistente, mediador e participantes), gera cenas estruturadas (slides, quizzes, simulações HTML e projetos PBL) e mantém edição visual ao vivo com persistência por proprietário.

### Experiência e Funcionalidades

- **Agent Workbench (`/`):** barra lateral retrátil com busca global (`Ctrl+K`), organização de cursos em pastas, *Base de conhecimento* e histórico de sessões de agente;
- **Compositor Multimodal (ProseMirror):** upload e parsing de materiais (PDFs, documentos, imagens, áudio/vídeo), menções `@` a cursos/materiais, comandos `/` de *skills* e transcrição por voz;
- **Modos Lado a Lado e Tela Cheia (`Learn | Edit`):** visualização simultânea do chat com o agente autor e da sala de aula ativa em abas, com alternância instantânea para edição visual de slides;
- **Internacionalização e Acessibilidade:** interface padrão em Português do Brasil (`pt-BR`), suporte completo a 12 idiomas e temas claro/escuro com tokens dedicados.

---

## Arquitetura Técnica

```mermaid
flowchart LR
    UI["Frontend Next.js 16 + React 19<br/>(Workbench, Slide Editor, PBL, Lousa)"] -->|HTTP / SSE| API["Route Handlers<br/>(app/api/**)"]
    API --> AUTH["OIDC + PKCE S256 &<br/>Owner Scoping"]
    API --> RUNNERS["Runners em Background<br/>(Agent, Generation, Extraction)"]
    RUNNERS --> AI["Camada Multi-Provedor<br/>(OpenAI, Anthropic, Google, DeepSeek...)"]
    API --> DB[("PostgreSQL<br/>Cursos, Sessões, Materiais, Chaves AES-256-GCM")]
    RUNNERS --> DB
```

### 1. Runtime Durável e Comunicação em Tempo Real (`instrumentation.ts`)

As operações longas não dependem de requisições HTTP bloqueantes. No boot do servidor Node, runners persistentes operam sobre filas em PostgreSQL com controle de *lease/heartbeat* e retomada segura após reinicializações:

- **`AgentRunner` (`lib/server/agent-runtime/`):** executa sessões de agente baseadas em *tool calling* (`@earendil-works/pi-agent-core` e `@earendil-works/pi-ai`), transmitindo eventos e deltas de ferramentas em tempo real via **Server-Sent Events (SSE)** (`/api/agent/sessions/[id]/events` e `/api/agent/owner-events`).
- **`GenerationRunner` (`lib/server/generation/`):** pipeline assíncrono que planeja roteiros, valida pré-requisitos, gera cenas em paralelo e publica progresso incremental (`/api/generation-runs/**`).
- **`MaterialExtractionRunner` (`lib/server/material-extraction/`):** processa documentos enviados em *worker threads* dedicadas, utilizando extração local via `unpdf` ou extratores OCR externos configuráveis.

### 2. Renderizadores de Cenas e Exportação (`components/scene-renderers/`)

- **Slides (`@openmaic/dsl` + `@openmaic/renderer` + `@openmaic/editor`):** renderização declarativa baseada em DSL próprio com suporte a fórmulas matemáticas (`KaTeX`), diagramas (`Mermaid`), gráficos (`ECharts` / `Chart.js`), cenas 3D (`Three.js`), quadro branco interativo e narração sincronizada.
- **Quizzes:** questões estruturadas com correção determinística e avaliação assistida por IA (`/api/quiz-grade`).
- **Simulações HTML:** execução isolada via `InteractiveIframeHost` com políticas restritas de sandbox e CSP.
- **Aprendizagem Baseada em Projetos (PBL):** workspace com editor de código (`@monaco-editor/react`), terminal (`@xterm/xterm`) e acompanhamento por etapas.
- **Exportação e Importação:** conversão para PowerPoint com fórmulas OMML (`pptxgenjs` + `mathml2omml`), pacote HTML standalone offline, pacote ZIP completo e importação de `.pptx` (`@openmaic/importer`).

### 3. Pacotes Internos do Monorepo (`packages/`)

| Pacote | Responsabilidade |
| --- | --- |
| `@openmaic/dsl` | Esquemas e contratos estruturais de cenas, slides e elementos |
| `@openmaic/geometry` | Cálculos geométricos, coordenadas e layout do canvas |
| `@openmaic/generation` | Prompts, validadores e pipeline de geração de conteúdo educacional |
| `@openmaic/renderer` | Motor de renderização de slides, tipografia e geração de snapshots |
| `@openmaic/editor` | Editor visual interativo para manipulação direta de slides e elementos |
| `@openmaic/importer` | Parser e conversor de arquivos `.pptx` e pacotes de sala de aula |
| `@openmaic/storage` | Persistência em PostgreSQL, migrações aditivas e armazenamento de ativos (disco/S3) |
| `mathml2omml` / `pptxgenjs` | Conversão de expressões matemáticas MathML para OMML e exportação PPTX |

---

## Segurança e Isolamento Multi-Conta

- **Autenticação OIDC (`lib/server/identity/`):** fluxo **Authorization Code + PKCE (`S256`)** com validação estrita de `state` e `nonce` e sessões revogáveis armazenadas em PostgreSQL.
- **Escopo por Proprietário (`ownerId`):** todas as consultas e mutações em cursos (`/api/stages/**`), pastas (`/api/folders/**`), materiais (`/api/materials/**`), sessões de agente (`/api/agent/**`), métricas de uso (`/api/usage`) e configurações são filtradas e validadas no servidor pelo identificador imutável da conta autenticada.
- **Cofre BYOK (`lib/server/secret-box.ts`):** chaves de API configuradas por cada usuário são cifradas em repouso com **AES-256-GCM** e AAD vinculado ao provedor; apenas sufixos mascarados são devolvidos ao cliente e tokens sensíveis são redatados automaticamente dos logs (`lib/logger.ts`).
- **Proteção contra SSRF e Abuso (`lib/server/ssrf-guard.ts`, `lib/server/abuse-controls.ts`):** validação de URLs e bloqueio de redes privadas em requisições server-side, além de limites de taxa e cotas por proprietário.

---

## Stack Tecnológica

| Camada | Tecnologias |
| --- | --- |
| **Core Web** | Next.js 16 (App Router / Turbopack), React 19, TypeScript 5, Tailwind CSS v4 |
| **UI & Editores** | Radix UI, shadcn/ui, Motion, ProseMirror, Monaco Editor, xterm.js |
| **Visualização & Mídia** | KaTeX, Mermaid, ECharts, Chart.js, Three.js, Sharp, @napi-rs/canvas |
| **IA & Agentes** | Vercel AI SDK (`@ai-sdk/*`), Pi Agent Core, suporte multi-provedor (OpenAI, Anthropic, Google Gemini, DeepSeek, Azure, OpenRouter etc.) |
| **Banco & Storage** | PostgreSQL 16 (`pg`), armazenamento de objetos compatível com S3 |
| **Qualidade & Testes** | Vitest, Playwright, ESLint 9, Prettier |

---

## Relação com o Upstream e Licenças

O **VexaBoard** é um projeto open-source independente derivado do [OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) (Copyright © 2026 THU-MAIC, Licença MIT). O VexaBoard **não** é um projeto oficial do OpenMAIC nem possui endosso ou afiliação com a THU-MAIC.

- Licença raiz: [LICENSE](./LICENSE)
- Atribuição e resumo das alterações locais: [NOTICE.md](./NOTICE.md)
- Inventário de licenças de terceiros (`packages/mathml2omml` sob **LGPL-3.0-or-later** e dependências): [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
- Política de segurança: [SECURITY.md](./SECURITY.md)
