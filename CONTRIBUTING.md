# Contribuindo para o VexaBoard

Obrigado pelo interesse em contribuir para o **VexaBoard**!

O VexaBoard é um portal open-source independente para criação e gestão de salas de aula interativas com IA, construído sobre a base OpenMAIC (MIT, THU-MAIC). Mantemos compatibilidade com os pacotes internos `@openmaic/*` e com o esquema de persistência para facilitar manutenção e atualizações.

## Pré-requisitos

- **Node.js** `>= 22.19.0`
- **pnpm** `10.28.0` (via Corepack: `corepack enable && corepack prepare pnpm@10.28.0 --activate`)
- **PostgreSQL 16+** (ou Docker para `pnpm db:up`)

## Fluxo de Desenvolvimento

1. Instale as dependências:
   ```bash
   pnpm install
   ```
2. Copie `.env.example` para `.env.local` e configure `DATABASE_URL`. **Nunca** faça commit de `.env.local` nem de credenciais.
3. Inicie o servidor local:
   ```bash
   pnpm dev
   ```

## Diretrizes de Código

- **Idioma e i18n**: O VexaBoard tem foco primário em **Português do Brasil (`pt-BR`)**, mantendo todos os 12 idiomas suportados funcionando. Nunca coloque textos visíveis ao usuário diretamente em JSX; adicione as chaves em todos os arquivos de `lib/i18n/locales/*.json` e valide com `pnpm check:i18n-keys`.
- **Fronteira de identidade (`lib/server/identity/host/`)**: Todo código que lê cabeçalhos de credenciais ou cookies de sessão deve permanecer dentro de `lib/server/identity/host/`. Nunca valide permissões pela forma/prefixo do `ownerId`.
- **Escopo por proprietário**: Toda leitura e escrita de cursos privados, ativos, materiais, sessões, uso e configurações deve respeitar o `ownerId` autenticado no servidor.
- **Migrações compatíveis**: Alterações em tabelas PostgreSQL devem ser não destrutivas e compatíveis com bancos já implantados.
- **Pacotes publicados (`packages/@openmaic/*`)**: Evite alterar arquivos sob `packages/@openmaic/*` apenas por branding. Caso um comportamento publicado precise mudar, atualize a versão do `package.json` correspondente e valide com `pnpm check:package-versions`.
- **Neutralidade de provedor**: Não fixe um único modelo ou fornecedor de IA nas camadas compartilhadas.

## Verificações Obrigatórias Antes de Abrir um PR

```bash
pnpm check:i18n-keys
pnpm lint
npx tsc --noEmit
pnpm test
pnpm build
```

## Licenciamento e Atribuição

- Alterações de autoria do VexaBoard são contribuídas sob a **Licença MIT**.
- Preserve integralmente `LICENSE`, `NOTICE.md`, `THIRD_PARTY_NOTICES.md` e `packages/mathml2omml/LICENSE` (LGPL-3.0-or-later).
