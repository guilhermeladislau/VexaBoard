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

O **VexaBoard** é um portal open-source independente para criação, edição, apresentação e gestão de salas de aula interativas multiagente com IA. Ele preserva toda a capacidade de geração de cursos, slides, quizzes, aprendizagem baseada em projetos (PBL), biblioteca de materiais e persistência em PostgreSQL do motor upstream **OpenMAIC**, adicionando:

- **Identidade própria VexaBoard** (marca, ícones, manifesto web e experiência padrão em `pt-BR`, mantendo os 12 idiomas suportados);
- **Autenticação multiusuário padrão OIDC** (Authorization Code + PKCE `S256` + `state` + `nonce`) com sessões revogáveis em PostgreSQL;
- **Isolamento estrito por conta no servidor** para cursos privados, cenas, ativos, materiais, sessões de chat, registros de uso e chaves de provedores;
- **Modelo BYOK seguro** com chaves criptografadas em repouso por conta (`AES-256-GCM`) e proteção de boot contra subsídio acidental em modo público;
- **Operação de produção reproduzível** com Docker Compose separado para produção, health check com prontidão do PostgreSQL, scripts de backup/restauração verificados por SHA-256 e pipeline de CI.

---

## Requisitos

- **Node.js** `>= 22.19.0`
- **pnpm** `10.28.0` (`corepack enable && corepack prepare pnpm@10.28.0 --activate`)
- **PostgreSQL** `16+` (local ou via Docker)

---

## Início Rápido (Desenvolvimento / Uso Pessoal)

```bash
# 1. Instale dependências e compile os pacotes do workspace
pnpm install

# 2. Suba o PostgreSQL de desenvolvimento (opcional se já tiver PostgreSQL local)
pnpm db:up

# 3. Crie .env.local a partir do exemplo e configure DATABASE_URL
cp .env.example .env.local
# Defina:
#   DATABASE_URL=postgres://openmaic:openmaic-dev@127.0.0.1:5432/openmaic
#   VEXABOARD_DEPLOYMENT_MODE=personal
#   OWNER_SINGLE_USER=true

# 4. Inicie o servidor de desenvolvimento
pnpm dev
```

Acesse `http://localhost:3000`, abra **Configurações → Modelos** e configure sua própria chave de API de LLM (BYOK). Nenhum provedor de mídia, vídeo ou sandbox é obrigatório para iniciar o portal.

---

## Modos de Implantação

O VexaBoard exige escolha explícita do modo de operação via `VEXABOARD_DEPLOYMENT_MODE`:

| Modo | Uso indicado | Autenticação | Observações |
| --- | --- | --- | --- |
| `personal` | Desenvolvimento local ou servidor pessoal privado | `OWNER_SINGLE_USER=true` (+ `ACCESS_CODE` opcional) | Nunca exponha sem proteção em rede pública |
| `public` | Portal público multiusuário | **OIDC obrigatório** (`OIDC_ISSUER_URL`, `OIDC_CLIENT_ID`, etc.) | Desativa `anonymousFallback`, recusa `OWNER_SINGLE_USER=true` e bloqueia chaves pagas pelo operador por padrão |
| `shared-team` | Biblioteca única para uma equipe pequena | `PERSISTENCE_SHARED_OWNER_ID` + `ACCESS_CODE` obrigatório | `ACCESS_CODE` é um portão compartilhado, não login individual |

> **Importante:** `ACCESS_CODE` não é autenticação de usuários. Para portais multiusuário, utilize sempre `VEXABOARD_DEPLOYMENT_MODE=public` com um provedor OIDC (Keycloak, Authentik, Auth0, Google Workspace, etc.).

---

## Configuração BYOK e Provedores Opcionais

Consulte o guia completo em [docs/CONFIGURATION_BYOK.md](./docs/CONFIGURATION_BYOK.md).

- **Básico:** PostgreSQL + `OPENMAIC_SECRET_KEY` + provedor LLM configurado por cada usuário na interface web (`slot: llm`).
- **Opcionais (desabilitados/não obrigatórios por padrão):** TTS/ASR, geração de imagens, busca na web, OCR externo (PDF já funciona localmente com `unpdf`), exportação MP4 (`--profile video-export`) e sandboxes.

---

## Implantação em Produção, Backup e Operações

Consulte o guia completo em [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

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
