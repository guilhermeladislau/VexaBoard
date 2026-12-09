<p align="center">
  <img src="./public/vexaboard-logo-horizontal.png" alt="VexaBoard" height="72" />
</p>

<h1 align="center">VexaBoard</h1>

<p align="center">
  <strong>Portal open-source para criar e gerenciar salas de aula interativas com apoio de IA.</strong><br/>
  Focado em Português do Brasil (<code>pt-BR</code>), auto-hospedável, multiusuário via OIDC e baseado no modelo BYOK (<em>Traga Sua Própria Chave</em>).
</p>

---

## Visão Geral

O **VexaBoard** é um portal open-source independente para criação, edição, apresentação e gestão de salas de aula interativas multiagente com IA, derivado do motor **OpenMAIC**. A interface principal adota o **Agent Workbench** na rota `/`:

- **Navegação unificada:** barra lateral retrátil com busca global (`Ctrl+K`), *Meus cursos* (organização em pastas), *Base de conhecimento* e histórico de conversas;
- **Compositor inteligente:** suporte a anexos (PDFs, documentos e mídias), menções `@` a cursos/materiais, comandos `/` de *skills* e ditado por voz;
- **Sala de aula lado a lado (`Learn | Edit`):** geração de slides, quizzes, aprendizagem baseada em projetos (PBL) e edição ao vivo com persistência em PostgreSQL;
- **Identidade e internacionalização:** interface em `pt-BR` por padrão (mantendo os 12 idiomas suportados), tema claro e escuro;
- **Segurança multiusuário e BYOK:** autenticação padrão **OIDC** (Authorization Code + PKCE `S256` + `state` + `nonce`), isolamento estrito por conta no servidor e chaves de provedores criptografadas em repouso (`AES-256-GCM`).

---

## Requisitos

- **Node.js** `>= 22.19.0` (o repositório traz `.nvmrc`; com nvm: `nvm use`)
- **pnpm** `10.28.0` (`corepack enable && corepack prepare pnpm@10.28.0 --activate`)
- **PostgreSQL** `16+` (obrigatório — local ou via Docker)

---

## Início Rápido (Desenvolvimento / Uso Pessoal)

```bash
# 1. Ative o pnpm (caso ainda não tenha) e instale as dependências
corepack enable
pnpm install

# 2. Suba o PostgreSQL local (opcional se já tiver PostgreSQL rodando)
pnpm db:up
# ou: docker compose -f docker-compose.db.yml up -d

# 3. Configure o ambiente local
cp .env.example .env.local
```

Edite `.env.local` e defina no mínimo:

```env
DATABASE_URL=postgres://openmaic:openmaic-dev@127.0.0.1:5432/openmaic
VEXABOARD_DEPLOYMENT_MODE=personal
OWNER_SINGLE_USER=true
NEXT_PUBLIC_WORKBENCH_ENABLED=true
OPENMAIC_AGENT_RUNTIME_ENABLED=true
```

- Se precisar de uma chave secreta fixa para criptografar chaves de IA salvas, defina `OPENMAIC_SECRET_KEY` (caso contrário uma chave é gerada em `data/instance-secret.key` — faça backup dela).
- Chaves de provedores de IA (OpenAI, Anthropic, Google, DeepSeek etc.) podem ser definidas no `.env.local` **apenas no modo `personal`**, ou configuradas pela interface em **Configurações → Modelos** (BYOK).
- **Nunca versione `.env.local`** (já ignorado no `.gitignore`).

```bash
# 4. Inicie o servidor de desenvolvimento
pnpm dev
```

Acesse `http://localhost:3000`.

### Rodar build de produção localmente

```bash
pnpm build
node .next/standalone/server.js
```

Verifique a saúde do servidor em `http://localhost:3000/api/health` (retorna HTTP `200` quando o PostgreSQL está pronto).

---

## Modos de Implantação

O VexaBoard exige escolha explícita do modo de operação via `VEXABOARD_DEPLOYMENT_MODE`:

| Modo | Uso indicado | Autenticação | Observações |
| --- | --- | --- | --- |
| `personal` | Desenvolvimento local ou servidor pessoal privado | `OWNER_SINGLE_USER=true` (+ `ACCESS_CODE` opcional) | Nunca exponha sem proteção em rede pública |
| `public` | Portal público multiusuário | **OIDC obrigatório** (`OIDC_ISSUER_URL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_SESSION_SECRET`) | Desativa `anonymousFallback`, recusa `OWNER_SINGLE_USER=true` e bloqueia chaves pagas pelo operador por padrão |
| `shared-team` | Biblioteca única para uma equipe pequena | `PERSISTENCE_SHARED_OWNER_ID` + `ACCESS_CODE` obrigatório | `ACCESS_CODE` é um portão compartilhado, não login individual |

> **Importante:** `ACCESS_CODE` não substitui autenticação de usuários. Para portais multiusuário na internet, utilize sempre `VEXABOARD_DEPLOYMENT_MODE=public` com um provedor OIDC (Keycloak, Authentik, Auth0, Google Workspace etc.).

---

## Configuração BYOK e Provedores Opcionais

Consulte o guia completo em [docs/CONFIGURATION_BYOK.md](./docs/CONFIGURATION_BYOK.md).

- **Básico:** PostgreSQL + `OPENMAIC_SECRET_KEY` + provedor LLM configurado na interface (`slot: llm`).
- **Opcionais (não obrigatórios para iniciar):** TTS/ASR, geração de imagens, busca na web, OCR externo (PDF já funciona localmente com `unpdf`), exportação MP4 (`--profile video-export`) e sandboxes.

---

## Deploy (Vercel, Docker e VPS)

Consulte o passo a passo completo em **[DEPLOY](./DEPLOY)** e o guia detalhado de produção em **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)**.

- **Vercel:** possível subir frontend + rotas `/api/**` conectando PostgreSQL externo (Neon/Supabase) + `OPENMAIC_SECRET_KEY` + S3/R2, porém workers em background (`instrumentation.ts`) e geração longa têm limitações de timeout em Serverless Functions.
- **Docker / VPS / Railway / Render (100% funcional):**

```bash
cp .env.production.example .env.production
# Preencha POSTGRES_PASSWORD, OPENMAIC_SECRET_KEY, VEXABOARD_PUBLIC_URL e OIDC_*
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

Backup e restauração com verificação de integridade (`SHA256SUMS`):

```bash
DATABASE_URL=postgres://... ./scripts/backup-vexaboard.sh --output-dir ./backups/manual
DATABASE_URL=postgres://... ./scripts/restore-vexaboard.sh --input-dir ./backups/manual --confirm
```

---

## Problemas Comuns

| Sintoma | Causa provável |
| --- | --- |
| Servidor não inicia e reclama de `DATABASE_URL` | PostgreSQL não está rodando ou a string de conexão está incorreta |
| Erro de boot sobre `VEXABOARD_DEPLOYMENT_MODE` | Modo `public` sem OIDC configurado; use `personal` localmente |
| Chaves de IA salvas deixam de funcionar | `OPENMAIC_SECRET_KEY` ou `data/instance-secret.key` foi alterado |
| `pnpm: command not found` | Execute `corepack enable` para ativar o `pnpm` |

---

## Verificação e Testes

```bash
pnpm check:i18n-keys
pnpm lint
npx tsc --noEmit
pnpm test
pnpm build
```

---

## Contribuição e Segurança

- Guia de contribuição: [CONTRIBUTING.md](./CONTRIBUTING.md)
- Política de segurança e reporte de vulnerabilidades: [SECURITY.md](./SECURITY.md)
- Documentos auxiliares e históricos (changelog, guia de manutenção, specs internos): [`docs/extras/`](./docs/extras)

---

## Relação com o Upstream e Licenças

O **VexaBoard** é um projeto open-source independente derivado do [OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) (Copyright © 2026 THU-MAIC, Licença MIT). O VexaBoard **não** é um projeto oficial do OpenMAIC nem possui endosso ou afiliação com a THU-MAIC.

- Licença raiz (código upstream MIT e contribuições VexaBoard sob MIT): [LICENSE](./LICENSE)
- Declaração de atribuição e resumo das alterações locais: [NOTICE.md](./NOTICE.md)
- Inventário completo de licenças de terceiros, fontes e conformidade **LGPL-3.0-or-later** (`packages/mathml2omml`): [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
