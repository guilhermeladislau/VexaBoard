# Como rodar o VexaBoard

Guia rápido para rodar o projeto localmente. Para produção, veja [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md); para chaves de IA, veja [docs/CONFIGURATION_BYOK.md](docs/CONFIGURATION_BYOK.md).

## 1. Pré-requisitos

- **Node.js 22.19+** (o repositório traz `.nvmrc`; com nvm: `nvm use`)
- **pnpm** (via `corepack enable`)
- **PostgreSQL** acessível (obrigatório). Opções:
  - Docker: `docker compose -f docker-compose.db.yml up -d` (sobe um PostgreSQL local isolado), ou
  - um PostgreSQL já instalado na sua máquina.

## 2. Instalar dependências

```bash
corepack enable
pnpm install
```

O `postinstall` já compila os pacotes internos em `packages/`.

## 3. Configurar o ambiente

```bash
cp .env.example .env.local
```

Edite `.env.local` e defina no mínimo:

```env
DATABASE_URL=postgres://usuario:senha@127.0.0.1:5432/vexaboard
VEXABOARD_DEPLOYMENT_MODE=personal
NEXT_PUBLIC_WORKBENCH_ENABLED=true
OPENMAIC_AGENT_RUNTIME_ENABLED=true
```

- `personal`: uso individual na sua máquina, sem login OIDC. É o modo recomendado para desenvolvimento.
- Se precisar de uma chave secreta fixa para guardar chaves de IA criptografadas, defina `OPENMAIC_SECRET_KEY` (caso contrário é gerada em `data/instance-secret.key`; faça backup dela).
- Chaves de provedores de IA (OpenAI, Anthropic, Google etc.) podem ser colocadas no `.env.local` **apenas no modo `personal`**, ou configuradas pela interface (BYOK).

> Nunca versione o `.env.local` (já está no `.gitignore`).

## 4. Rodar em desenvolvimento

```bash
pnpm dev
```

Abra <http://localhost:3000>. A interface abre em português do Brasil.

## 5. Rodar em produção local

```bash
pnpm build
node .next/standalone/server.js
```

Verifique a saúde do serviço: <http://localhost:3000/api/health> (retorna `200` quando o banco está pronto).

## 6. Modo público com várias contas (opcional)

Defina `VEXABOARD_DEPLOYMENT_MODE=public` e configure um provedor OIDC no `.env.local`:

```env
OIDC_ISSUER_URL=https://seu-provedor/realms/vexaboard
OIDC_CLIENT_ID=vexaboard-web
OIDC_CLIENT_SECRET=...
OIDC_SESSION_SECRET=...   # 32+ caracteres
```

Neste modo o servidor se recusa a iniciar com chaves de IA pagas pelo operador, a menos que `VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC=true`. Use `.env.production.example` como base.

## 7. Docker (produção)

```bash
cp .env.production.example .env.production
# edite os valores
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

## 8. Backup e restauração

```bash
DATABASE_URL=postgres://... ./scripts/backup-vexaboard.sh
DATABASE_URL=postgres://... ./scripts/restore-vexaboard.sh --input-dir ./backups/<pasta> --confirm
```

## 9. Qualidade e testes

```bash
pnpm lint
pnpm exec tsc --noEmit
pnpm test
```

## Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| Servidor não inicia, reclama de `DATABASE_URL` | PostgreSQL não está rodando ou a URL está errada |
| Erro de boot sobre `VEXABOARD_DEPLOYMENT_MODE` | Modo `public` sem OIDC configurado; use `personal` localmente |
| Chaves de IA salvas deixam de funcionar | `OPENMAIC_SECRET_KEY` / `data/instance-secret.key` mudou |
| `pnpm: command not found` | Rode `corepack enable` |
