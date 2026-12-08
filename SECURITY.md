# Política de Segurança — VexaBoard

## Reportando Vulnerabilidades

Se você encontrar uma vulnerabilidade de segurança no **VexaBoard**, **não abra uma issue pública**.

- Reporte em privado pelos canais de segurança do repositório do VexaBoard (GitHub Security Advisories / contato dos mantenedores configurado no projeto).
- Inclua os passos para reprodução, impacto esperado, modo de implantação afetado (`public` vs `personal`) e, se possível, sugestão de mitigação.

> **Nota sobre o upstream:** O VexaBoard é um projeto open-source independente baseado no motor OpenMAIC (MIT, THU-MAIC). Vulnerabilidades específicas de módulos upstream também podem ser comunicadas com responsabilidade ao projeto OpenMAIC após coordenação.

## Modelo de Autenticação e Isolamento

### 1. Modo Público Multiusuário (`VEXABOARD_DEPLOYMENT_MODE=public`)
- Autenticação baseada em **OIDC** (Authorization Code + PKCE `S256` + `state` + `nonce`), com sessões revogáveis armazenadas em PostgreSQL (`vexaboard_auth_sessions`) e cookies `HttpOnly` assinados.
- Identidade de proprietário derivada de forma estável e não reatribuível a partir de `(issuer, sub)` (`oidc:<sha256>`), nunca de e-mail ou nome de usuário mutável.
- `anonymousFallback` é desativado (`false`) e o pré-mint de cookie anônimo é desabilitado (`OWNER_ANONYMOUS_PREMINT=false`).
- Credenciais ausentes, inválidas, expiradas ou revogadas falham de forma fechada (`401 INVALID_CREDENTIAL`) em todas as rotas protegidas.
- **Cursos privados (`is_public = false`, padrão)** e seus ativos, materiais, sessões de chat, registros de uso e configurações BYOK são isolados no servidor por `owner_id`. Outra conta autenticada recebe `404` (sem oráculo de existência) ao tentar ler ou inferir recursos privados de terceiros.

### 2. Modo Pessoal / Local (`VEXABOARD_DEPLOYMENT_MODE=personal` / `OWNER_SINGLE_USER=true`)
- Destinado a desenvolvimento local ou uso pessoal em rede privada/loopback (`127.0.0.1`).
- Nunca publique uma instalação `personal` na internet sem proteção adequada; nunca execute um portal público multiusuário como proprietário único compartilhado.

### 3. `ACCESS_CODE` não é login de usuário
- `ACCESS_CODE` continua sendo apenas um portão compartilhado opcional (por exemplo, para proteger uma instância pessoal/equipe). Ele **não** autentica contas individuais nem substitui OIDC em implantações multiusuário.

### 4. Provedores BYOK, Proteção SSRF e Serviços Opcionais
- Chaves BYOK salvas pelos usuários são criptografadas em repouso com AES-256-GCM (`OPENMAIC_SECRET_KEY`) e particionadas por `owner_id`.
- Toda requisição server-side para URLs fornecidas por usuários passa pela proteção SSRF (`lib/server/ssrf-guard.ts` e `pinned-dispatcher.ts`).
- `ALLOW_LOCAL_NETWORKS=true` **nunca** deve ser habilitado em implantações públicas.
- Sandboxes e renderização MP4 permanecem desabilitados por padrão e exigem revisão explícita de isolamento, rede interna e cotas antes de serem expostos.
