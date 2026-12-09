<p align="center">
  <img src="./public/vexaboard-logo-horizontal.png" alt="VexaBoard" height="72" />
</p>

<h1 align="center">VexaBoard</h1>

<p align="center">
  <strong>Portal interativo para criação e condução de salas de aula multiagente com apoio de IA.</strong><br/>
  Interface em Português do Brasil (<code>pt-BR</code>), Agent Workbench unificado, editor visual e modo multiusuário.
</p>

---

## Sobre o Projeto

O **VexaBoard** é um portal web para criar, editar e apresentar experiências educacionais interativas com múltiplos agentes de IA (professor assistente, participantes e mediadores), reunindo criação assistida por agentes e sala de aula interativa em um único ambiente.

### Principais Recursos

- **Agent Workbench unificado:** barra lateral retrátil, busca global (`Ctrl+K`), organização de cursos em pastas, biblioteca de materiais e histórico de sessões;
- **Compositor multimodal:** suporte a anexos (PDFs, documentos e mídias), menções `@` a cursos/materiais da base de conhecimento, comandos `/` de *skills* e ditado por voz;
- **Sala de aula interativa (`Learn | Edit`):** geração e edição ao vivo de slides, quizzes, simulações HTML e projetos em PBL (*Project-Based Learning*) com quadro interativo;
- **Multi-idioma e temas:** experiência padrão em Português do Brasil (`pt-BR`) com suporte a 12 idiomas e temas claro/escuro;
- **Segurança e isolamento por conta:** autenticação OIDC (Authorization Code + PKCE `S256`), isolamento de dados por usuário em PostgreSQL e proteção criptográfica (`AES-256-GCM`) para chaves de provedores configuradas na conta (BYOK).

---

## Stack Tecnológica

- **Frontend e API:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Persistência:** PostgreSQL
- **IA e Renderização:** integração multi-provedor (OpenAI, Anthropic, Google Gemini, DeepSeek e outros), extração de documentos (`unpdf`), KaTeX, ECharts, Monaco Editor e Playwright

---

## Relação com o Upstream e Licenças

O **VexaBoard** é um projeto open-source independente derivado do [OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) (Copyright © 2026 THU-MAIC, Licença MIT). O VexaBoard **não** é um projeto oficial do OpenMAIC nem possui endosso ou afiliação com a THU-MAIC.

- Licença raiz: [LICENSE](./LICENSE)
- Atribuição e resumo das alterações locais: [NOTICE.md](./NOTICE.md)
- Licenças de terceiros (`packages/mathml2omml` sob LGPL-3.0-or-later e dependências): [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
- Política de segurança: [SECURITY.md](./SECURITY.md)
