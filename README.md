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

- Defina `OPENMAIC_SECRET_KEY` se quiser uma chave fixa para criptografar chaves de IA salvas (caso contrário ela é gerada em `data/instance-secret.key` — faça backup dela).
- Chaves de provedores de IA podem ser colocadas no `.env.local` **apenas no modo `personal`**, ou configuradas pela interface em **Configurações → Modelos** (BYOK).
- **Nunca versione `.env.local`** (já ignorado no `.gitignore`).

```bash
# 4. Inicie o servidor de desenvolvimento
pnpm dev
```

Acesse `http://localhost:3000`.

### Build de produção local

```bash
pnpm build
node .next/standalone/server.js
```

Verifique a saúde do servidor em `http://localhost:3000/api/health` (retorna HTTP `200` quando o PostgreSQL está pronto).

---

## Modos de Implantação e BYOK

O VexaBoard exige escolha explícita do modo de operação via `VEXABOARD_DEPLOYMENT_MODE`:

| Modo | Uso indicado | Autenticação | Observações |
| --- | --- | --- | --- |
| `personal` | Desenvolvimento local ou servidor pessoal privado | `OWNER_SINGLE_USER=true` (+ `ACCESS_CODE` opcional) | Nunca exponha sem proteção em rede pública |
| `public` | Portal público multiusuário | **OIDC obrigatório** (`OIDC_ISSUER_URL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_SESSION_SECRET`) | Desativa `anonymousFallback`, recusa `OWNER_SINGLE_USER=true` e bloqueia chaves pagas pelo operador por padrão |
| `shared-team` | Biblioteca única para uma equipe pequena | `PERSISTENCE_SHARED_OWNER_ID` + `ACCESS_CODE` obrigatório | `ACCESS_CODE` é um portão compartilhado, não login individual |

> **Importante:** `ACCESS_CODE` não substitui autenticação individual. Para portais multiusuário na internet, utilize sempre `VEXABOARD_DEPLOYMENT_MODE=public` com um provedor OIDC (Keycloak, Authentik, Auth0, Google Workspace etc.).

### Configuração BYOK (Slots e Segurança)

Um portal recém-implantado inicia apenas com PostgreSQL (`DATABASE_URL`) e nenhuma chave configurada no servidor. Cada conta gerencia seus próprios provedores na interface web (`workspace_model_config`, isolada por `owner_id` e criptografada com `AES-256-GCM` via `OPENMAIC_SECRET_KEY`):

- **`llm`**: slot principal para geração de aulas, roteiros e slides (demais slots de texto herdam dele);
- **`classroom`** *(opcional)*: modelo com suporte a *tool calling* para chat interativo na sala de aula;
- **`agent`** *(opcional)*: modelo com suporte a *tool calling* para o Agent Workbench;
- **Provedores opcionais (não obrigatórios):** extração de PDF já funciona localmente via `unpdf`; TTS, ASR, imagens, busca na web, OCR externo, vídeo MP4 (`--profile video-export`) e sandboxes são opcionais.

Exemplo opcional de configuração declarativa (`openmaic.yml`) para implantações pessoais:

```yaml
providers:
  openai:
    preset: openai
    apiKey: ${OPENAI_API_KEY}
slots:
  llm:
    model: openai:gpt-5.4
```

---

## Deploy: Vercel vs Docker / VPS

### É possível subir Frontend e Backend na Vercel?

**Sim, tecnicamente é possível**, pois frontend (`app/`) e backend (`app/api/**`) vivem no mesmo projeto **Next.js 16 (App Router)**. **Porém, há limitações importantes na Vercel:**

| Recurso | Na Vercel (Serverless) | Em Docker / VPS / Railway / Render |
| --- | --- | --- |
| Interface web, OIDC e rotas de API curtas | Funciona normalmente | Funciona normalmente |
| Banco de dados PostgreSQL | Requer Postgres externo (Neon, Supabase etc.) | Incluso no `docker-compose.prod.yml` ou externo |
| **Agent Workbench e geração longa (`instrumentation.ts`)** | **Limitado / pode dar timeout:** `AgentRunner`, `GenerationRunner` e `MaterialExtractionRunner` usam workers em memória e streams SSE longos; Serverless Functions congelam após responder e têm timeout (10s–60s no Hobby; até 300s–800s no Pro) | **100% funcional** (processo Node contínuo) |
| Armazenamento (`data/`) | Disco efêmero — exige `OPENMAIC_SECRET_KEY` fixa e S3/R2 (`ASSET_S3_BUCKET`) | Persistente em volume (`vexaboard-data`) |
| Exportação MP4 (`render-service`) e Sandbox | Não suportado | Suportado via `--profile video-export` |

### Passo a passo — Subir na Vercel

1. **Crie um PostgreSQL externo** (ex.: **Neon** ou **Supabase**) e copie a string `DATABASE_URL` (`postgres://usuario:senha@host:5432/vexaboard?sslmode=require`).
2. **Importe o repositório do GitHub** em [vercel.com](https://vercel.com) (**Add New… → Project**) com:
   - **Framework Preset:** `Next.js`
   - **Install Command:** `pnpm install`
   - **Build Command:** `pnpm build`
   - *(Se o build Serverless acusar incompatibilidade com `output: 'standalone'` no `next.config.ts`, remova essa linha temporariamente apenas para Vercel.)*
3. **Configure as Environment Variables** na Vercel:

```env
DATABASE_URL=postgres://usuario:senha@host:5432/vexaboard?sslmode=require
OPENMAIC_SECRET_KEY=GERE_COM_OPENSSL_RAND_BASE64_32
VEXABOARD_DEPLOYMENT_MODE=personal
OWNER_SINGLE_USER=true
ACCESS_CODE=uma-senha-longa-aqui
NEXT_PUBLIC_WORKBENCH_ENABLED=true
OPENMAIC_AGENT_RUNTIME_ENABLED=true
```

*(Para uso público multiusuário, use `VEXABOARD_DEPLOYMENT_MODE=public`, `VEXABOARD_PUBLIC_URL=https://seu-projeto.vercel.app`, `OWNER_SINGLE_USER=false`, `OWNER_ANONYMOUS_PREMINT=false`, `TRUST_PROXY_HEADERS=true` e as variáveis `OIDC_*`. Para uploads grandes na Vercel, configure também `ASSET_S3_BUCKET`, `ASSET_S3_REGION`, `ASSET_S3_ENDPOINT`, `ASSET_S3_ACCESS_KEY_ID`, `ASSET_S3_SECRET_ACCESS_KEY` e `ASSET_BYTE_EGRESS=redirect`.)*

4. Clique em **Deploy** e valide `https://seu-projeto.vercel.app/api/health` (deve retornar HTTP `200`).

### Passo a passo — Produção 100% funcional com Docker (VPS / Railway / Coolify)

1. Copie e preencha o template de produção:

```bash
cp .env.production.example .env.production
```

2. Gere segredos fortes com `openssl rand -base64 32` (`OPENMAIC_SECRET_KEY`, `OIDC_SESSION_SECRET`) e `openssl rand -hex 24` (`POSTGRES_PASSWORD`).
3. Cadastre no provedor OIDC a Redirect URI `https://seu-dominio.exemplo.com/api/auth/oidc/callback` e suba os contêineres:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
curl -fsS http://127.0.0.1:3000/api/health
```

4. Coloque um proxy reverso TLS (Caddy ou Nginx) na frente de `127.0.0.1:3000` com `proxy_buffering off` e `client_max_body_size 200m`.
5. Backup e restauração com verificação de integridade (`SHA256SUMS`):

```bash
DATABASE_URL=postgres://... ./scripts/backup-vexaboard.sh --output-dir ./backups/manual
DATABASE_URL=postgres://... ./scripts/restore-vexaboard.sh --input-dir ./backups/manual --confirm
```

---

## Subir para o GitHub

```bash
cd /home/guiwtf/Programação/VexaBoard
git remote add origin https://github.com/SEU_USUARIO/vexaboard.git
git push -u origin main
```

---

## Problemas Comuns

| Sintoma | Causa provável |
| --- | --- |
| Servidor não inicia e reclama de `DATABASE_URL` | PostgreSQL não está rodando ou a URL de conexão está incorreta |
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

---

## Relação com o Upstream e Licenças

O **VexaBoard** é um projeto open-source independente derivado do [OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) (Copyright © 2026 THU-MAIC, Licença MIT). O VexaBoard **não** é um projeto oficial do OpenMAIC nem possui endosso ou afiliação com a THU-MAIC.

- Licença raiz (código upstream MIT e contribuições VexaBoard sob MIT): [LICENSE](./LICENSE)
- Declaração de atribuição e resumo das alterações locais: [NOTICE.md](./NOTICE.md)
- Inventário completo de licenças de terceiros, fontes e conformidade **LGPL-3.0-or-later** (`packages/mathml2omml`): [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
