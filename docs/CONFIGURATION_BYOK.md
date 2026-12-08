# Configuração de Provedores de IA (BYOK) — VexaBoard

O **VexaBoard** adota o modelo **Bring Your Own Key (BYOK — Traga Sua Própria Chave)** na primeira versão open-source. Isso significa que um portal recém-implantado pode iniciar apenas com **PostgreSQL** (`DATABASE_URL`) e **nenhuma chave de provedor configurada no servidor**. Cada usuário autenticado configura suas próprias chaves nas **Configurações de Modelos** da interface web.

## 1. Requisitos Mínimos do Portal

| Componente | Obrigatório? | Observação |
| --- | --- | --- |
| PostgreSQL (`DATABASE_URL`) | Sim | Armazena cursos, sessões, materiais, configurações criptografadas e sessões OIDC |
| Segredo da instância (`OPENMAIC_SECRET_KEY`) | Recomendado (obrigatório em produção com múltiplas réplicas) | Criptografa (AES-256-GCM) as chaves de provedores salvas por cada conta no banco |
| Provedor LLM (BYOK na interface web) | Sim, para gerar ou conversar em aulas | Configurado por cada conta no slot `llm` |
| Provedores de mídia/pesquisa/sandbox/vídeo | Não | Totalmente opcionais |

## 2. Slots Necessários para Aulas e Chat

Cada conta gerencia seus próprios provedores e atribuições de slots via `GET/PUT /api/model-config` (armazenados na tabela `workspace_model_config`, particionada por `owner_id`):

- **`llm`**: Slot principal de geração de aulas, roteiros, slides e avaliações. Todos os slots de texto abaixo herdam de `llm` quando não sobrescritos.
- **`classroom`** (opcional, herda de `llm`): Modelo usado no chat interativo da sala de aula (requer suporte a *tool calling*).
- **`agent`** (opcional, necessário apenas com o Workbench habilitado): Modelo de agente com suporte a *tool calling* para edição/construção assistida.

### Segurança e Isolamento das Chaves BYOK

1. **Criptografia em repouso**: Chaves (`apiKey` e credenciais) nunca são salvas em texto puro; são seladas com **AES-256-GCM** usando `OPENMAIC_SECRET_KEY` (ou `data/instance-secret.key` em instalações de instância única) e associadas ao `providerId` como AAD.
2. **Isolamento por conta**: Cada conta possui sua própria linha em `workspace_model_config` (`owner_id`). Uma conta nunca pode visualizar, listar ou utilizar a chave ou configuração de modelos de outra conta.
3. **Sem vazamento no cliente ou logs**: A API retorna apenas máscaras (`…xxxx`), nunca a chave original. O logger do servidor mascara tokens `Bearer`, `apiKey`, `client_secret` e cookies de sessão.
4. **Proteção contra subsídio acidental em modo público**: Em `VEXABOARD_DEPLOYMENT_MODE=public`, o servidor **recusa iniciar** se detectar chaves de provedores pagas pelo operador em `.env` ou `openmaic.yml`, a menos que `VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC=true` seja habilitado explicitamente junto com cotas e controle de custos.
5. **ChatGPT Plan**: Restrito exclusivamente a instalações pessoais (`OWNER_SINGLE_USER=true`) e automaticamente indisponível no modo público multiusuário.

## 3. Provedores Opcionais (Não Obrigatórios para o Portal Básico)

Nenhuma das integrações abaixo é necessária para iniciar o VexaBoard ou gerar aulas com slides e quizzes:

- **Leitura de PDF/Documentos (`document`)**: O VexaBoard inclui extração local via `unpdf` sem necessidade de chave externa. Extratores opcionais (MinerU, DeepSeek OCR, AliDocMind, MiniCPM-OCR) podem ser configurados apenas se desejar OCR avançado.
- **Síntese de Voz / Narração (`tts`) e Reconhecimento de Voz (`asr`)**: Opcionais; aulas funcionam normalmente sem narração ou usando síntese nativa do navegador.
- **Geração de Imagens (`image`)**: Opcional para ilustrações geradas por IA nos slides.
- **Busca na Web (`webSearch`)**: Opcional (Tavily, Exa, Firecrawl, Brave, SearXNG auto-hospedado, etc.).
- **Geração e Exportação de Vídeo MP4 (`video` / `render-service`)**: Desabilitado por padrão. A exportação de vídeo MP4 em servidor requer o perfil opt-in `--profile video-export`, isolamento de rede (`render` internal) e `RENDER_QUEUE_MAX_JOBS_PER_OWNER >= 1` em implantações públicas.
- **Sandboxes de Execução (`sandbox`)**: Desabilitados por padrão. Não habilite sandboxes públicos sem isolamento de rede/execução e revisão explícita de cotas.

## 4. Uso Pago pelo Operador (Fase Futura)

Caso deseje oferecer chaves de IA custeadas centralmente pelo operador em uma implantação pública, trate isso como uma fase dedicada com:

- Cotas por conta (`VEXABOARD_MAX_DAILY_RUNS_PER_OWNER`, `VEXABOARD_MAX_COURSES_PER_OWNER`, `VEXABOARD_AI_RATE_LIMIT_PER_MIN`);
- Monitoramento de uso por conta (`GET /api/usage`, já filtrado por `ownerId`);
- Faturamento, alertas de gasto e resposta a abuso antes de definir `VEXABOARD_ALLOW_OPERATOR_KEYS_IN_PUBLIC=true`.
