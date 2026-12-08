# Guia de Implantação e Operações — VexaBoard

Este documento descreve como implantar, atualizar, monitorar e restaurar o **VexaBoard** em produção a partir de um checkout limpo.

---

## 1. Requisitos de Ambiente

- **Docker Engine** 24+ e **Docker Compose** v2 (para implantação em contêiner), **ou**
- **Node.js** `>= 22.19.0`, **pnpm** `10.28.0` e **PostgreSQL 16+** (para execução direta com `pnpm build && pnpm start`)
- **Proxy reverso com TLS** (Caddy, Nginx ou Traefik) terminando HTTPS na frente do VexaBoard
- **Provedor OIDC** (Keycloak, Authentik, Auth0, Okta, Zitadel, Google Workspace, etc.) para o modo multiusuário (`VEXABOARD_DEPLOYMENT_MODE=public`)

> **Nunca** execute `pnpm dev` (`next dev`) como serviço de produção. O `Dockerfile` compila e executa o servidor standalone de produção (`node --experimental-async-context-frame server.js`).

---

## 2. Configuração a partir de um Checkout Limpo

```bash
git clone <URL_DO_REPOSITORIO_VEXABOARD> vexaboard
cd vexaboard
cp .env.production.example .env.production
```

Gere segredos fortes:

```bash
openssl rand -base64 32   # use para OPENMAIC_SECRET_KEY
openssl rand -base64 32   # use para OIDC_SESSION_SECRET (opcional; padrão deriva de OPENMAIC_SECRET_KEY)
openssl rand -hex 24      # use para POSTGRES_PASSWORD
```

Preencha em `.env.production`:

- `VEXABOARD_DEPLOYMENT_MODE=public`
- `VEXABOARD_PUBLIC_URL=https://seu-dominio.exemplo.com`
- `OWNER_SINGLE_USER=false`
- `OWNER_ANONYMOUS_PREMINT=false`
- `TRUST_PROXY_HEADERS=true`
- `OPENMAIC_SECRET_KEY=<segredo-gerado>`
- `POSTGRES_PASSWORD=<senha-forte>`
- `OIDC_ISSUER_URL=https://auth.seu-dominio.exemplo.com/realms/vexaboard`
- `OIDC_CLIENT_ID=vexaboard-web`
- `OIDC_CLIENT_SECRET=<client-secret>`

No seu provedor OIDC, cadastre a **Redirect URI**:
```text
https://seu-dominio.exemplo.com/api/auth/oidc/callback
```

Suba a pilha de produção:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

Verifique o health check:

```bash
curl -fsS http://127.0.0.1:3000/api/health
```

A resposta deve retornar HTTP `200` com `"status": "ok"` e `"database": "ok"`.

---

## 3. Proxy Reverso com TLS (`TRUST_PROXY_HEADERS=true`)

O `docker-compose.prod.yml` publica a porta `3000` apenas em `127.0.0.1` e mantém o PostgreSQL em uma rede interna (`db`, sem porta exposta no host).

### Exemplo com Caddy

```caddyfile
vexaboard.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

### Exemplo com Nginx

```nginx
server {
    listen 443 ssl http2;
    server_name vexaboard.example.com;

    client_max_body_size 200m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
    }
}
```

---

## 4. Persistência, Segredos e Atualizações Seguras

1. **Volumes persistentes**:
   - `vexaboard-postgres` (`/var/lib/postgresql/data`): cursos, cenas, sessões OIDC, materiais, pastas, configurações criptografadas.
   - `vexaboard-data` (`/app/data`): uploads legados, registros de uso e `instance-secret.key` (caso `OPENMAIC_SECRET_KEY` não seja definido).
2. **Chave de criptografia (`OPENMAIC_SECRET_KEY`)**:
   - Guarde `OPENMAIC_SECRET_KEY` em seu cofre de segredos junto com os backups do banco. Sem ela, chaves BYOK salvas não podem ser abertas e precisarão ser reinseridas pelos usuários.
3. **Migrações não destrutivas**:
   - As migrações de esquema rodam de forma idempotente e aditiva no boot. Antes de atualizar para uma nova versão, faça um backup completo e teste o upgrade em uma cópia do banco.
4. **Encerramento gracioso (`SIGTERM`)**:
   - `docker-compose.prod.yml` define `stop_grace_period: 35s` pareado com `OPENMAIC_AGENT_RUNTIME_STOP_TIMEOUT_MS=25000` para drenar execuções ativas antes de finalizar o processo.

---

## 5. Backup e Restauração

### Criar backup

```bash
DATABASE_URL=postgres://vexaboard:<SENHA>@127.0.0.1:5432/vexaboard \
  ./scripts/backup-vexaboard.sh --output-dir ./backups/$(date -u +%Y%m%dT%H%M%SZ) --data-dir ./data
```

O script gera `database.dump` (formato custom `pg_dump`), `data.tar.gz`, `manifest.json` e `SHA256SUMS`.

### Restaurar backup

```bash
DATABASE_URL=postgres://vexaboard:<SENHA>@127.0.0.1:5432/vexaboard \
  ./scripts/restore-vexaboard.sh --input-dir ./backups/<PASTA_DO_BACKUP> --data-dir ./data --confirm
```

O script valida `SHA256SUMS` antes de restaurar o banco e o diretório de dados.

---

## 6. Configuração de Remotes Git (`origin` vs `upstream`)

Ao preparar o repositório público do VexaBoard após aprovação do mantenedor:

```bash
git remote add origin <URL_DO_REPOSITORIO_VEXABOARD>
git remote add upstream https://github.com/THU-MAIC/OpenMAIC.git
git fetch upstream --no-tags
```

- `origin`: repositório oficial do **VexaBoard**.
- `upstream`: repositório original **OpenMAIC** (somente leitura para acompanhamento de correções e atualizações).
