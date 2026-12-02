README.mdMarkdown# 📅 CampusSpace — Sistema de Reservas Acadêmicas, Supabase & Google Calendar

> Sistema completo (API RESTful + Front-end React) desenvolvido para gerenciar o agendamento de salas e laboratórios acadêmicos com persistência em nuvem via **Supabase (PostgreSQL)**, autenticação e controle de perfis via **JWT (Supabase Auth)**, gestão de recursos/equipamentos declarados, bloqueios de exceção (feriados/manutenções), sistema de feedback pós-uso e strikes, cálculo de cronograma diário/semanal/mensal e sincronização individual com a **Google Calendar API (v3)** via **OAuth 2.0**.

---

## 🚀 Como Executar o Projeto Localmente

Siga os passos abaixo para rodar a aplicação no seu ambiente de desenvolvimento.

### Pré-requisitos

- **Node.js** (v18 ou superior)
- **Git**
- **Projeto no Supabase** (Banco PostgreSQL e Authentication)
- **Projeto no Google Cloud Console** (com a *Google Calendar API* ativada e credenciais **OAuth 2.0 Client ID** configuradas)

### Passo 1: Clonar o repositório e atualizar a branch

Abra o seu terminal e execute:

```bash
git clone [https://github.com/Fafazs/gerenciamentoSalaAPI.git](https://github.com/Fafazs/gerenciamentoSalaAPI.git)
cd gerenciamentoSalaAPI

### Passo 2: Instalar Dependências e Configurar o .env

Instale os pacotes necessários:

```bash
npm install
```

Crie um arquivo chamado .env na raiz do projeto contendo as seguintes variáveis:

```env
PORT=3000
URL_PROJ=[https://seu-projeto.supabase.co](https://seu-projeto.supabase.co)
API_KEY=sua_chave_service_role_do_supabase
TIMEZONE_OFFSET=-03:00
FRONTEND_URL=http://localhost:5173

# Integração Google Calendar (OAuth 2.0 por usuário)
GOOGLE_CLIENT_ID=seu_client_id_do_google.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=seu_client_secret_do_google
GOOGLE_REDIRECT_URI=http://localhost:3000/api/google/callback
```

**Nota sobre a integração com o Google Calendar (OAuth 2.0):** No Google Cloud Console, ative a Google Calendar API, configure a tela de consentimento OAuth (escopo https://www.googleapis.com/auth/calendar.events) e crie uma credencial ID do cliente OAuth 2.0 (Aplicativo da Web).Adicione http://localhost:3000/api/google/callback em URIs de redirecionamento autorizados.Cada usuário conecta ou desconecta sua própria agenda Google diretamente pelo sistema (Header ou página de Perfil). Caso o usuário não tenha o Google Calendar ativo, a reserva continua funcionando normalmente no banco sem travar o agendamento.A variável API_KEY no backend deve utilizar a chave service_role do Supabase para operações administrativas (auth.admin) e sincronização segura de perfis e reservas.
### Passo 3: Configurar as Tabelas no Supabase

No painel do Supabase, acesse o SQL Editor e execute os scripts de criação das tabelas (users, salas, horarios_funcionamento, reservas, bloqueios_excecoes, eventos_sincronizados, feedbacks_reservas e strikes), bem como a trigger on_auth_user_created para sincronização automática de auth.users com public.users, conforme detalhado na Seção 6 (Modelagem do Banco de Dados).
### Passo 4: Rodar o Servidor

Inicie o servidor de desenvolvimento da API:

```bash
npm run dev
# ou
npx nodemon index.js
```

A API estará disponível em http://localhost:3000/api.
## 🛠️ Tecnologias, Frameworks e Bibliotecas

Tecnologia / BibliotecaFunção no ProjetoNode.jsAmbiente de execução JavaScript assíncrono no lado do servidor.Express.jsFramework web para estruturação de rotas REST, middlewares de autenticação/permissão e controllers.@supabase/supabase-jsSDK cliente oficial para integração com o banco PostgreSQL em nuvem, políticas RLS e autenticação JWT via Supabase Auth (auth.admin e sessões).googleapisSDK oficial do Google para autenticação OAuth 2.0 por usuário e sincronização com a API do Google Calendar (v3).corsLiberação controlada de requisições Cross-Origin entre o front-end React e a API Express.dotenvGerenciamento de variáveis de ambiente para isolamento de chaves sensíveis (URL_PROJ, API_KEY, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, FRONTEND_URL).morganMiddleware de logging HTTP para monitoramento de requisições, status codes e tempo de resposta no terminal.React + Vite + Lucide ReactInterface web responsiva (temas Light/Dark), calendário interativo (TimelineCalendar e CalendarPicker), modais de agendamento/feedback e gestão de perfil.
## 📑 Índice

IntroduçãoVisão Geral do ProdutoRequisitos FuncionaisRequisitos Não FuncionaisEngenharia de Software e Arquitetura (Fluxos)Modelagem do Banco de DadosEstratégia de Integração de DadosGestão de Riscos e MonitoramentoPlano de Implementação (Evolução Arquitetural)
## 1. Introdução

Este documento formaliza a especificação de requisitos, a modelagem relacional em nuvem e a arquitetura de integração do CampusSpace, sistema de gerenciamento e agendamento de salas e laboratórios acadêmicos. O projeto resolve conflitos de ocupação (double-booking), falta de visibilidade sobre equipamentos disponíveis e janelas ociosas, agendamentos indevidos em finais de semana ou feriados e falhas de acompanhamento pós-uso, integrando o banco de dados no Supabase à agenda pessoal de cada usuário no Google Calendar.
## 2. Visão Geral do Produto

O sistema combina uma API RESTful em Node.js/Express com uma interface web interativa em React, permitindo autenticação completa, controle de perfis (USER — Aluno/Professor — e ADMIN), gestão de salas com categorias e recursos normalizados, validação rigorosa de agendamentos, monitoramento de ocupação em múltiplos períodos e sincronização bidirecional via OAuth 2.0 com o Google Calendar.
### 2.1 Objetivo

Automatizar todo o ciclo de vida das reservas acadêmicas — cadastro, consulta por dia/semana/mês, declaração obrigatória de equipamentos, edição, cancelamento, exclusão e avaliação pós-uso — garantindo integridade no Supabase (PostgreSQL) e reflexo direto na agenda pessoal do usuário no Google Calendar.
### 2.2 Justificativa

A plataforma unifica a governança administrativa dos espaços físicos com a autonomia de alunos e professores. Ao bloquear sobreposições de horário, finais de semana, feriados/exceções e usuários com acúmulo de penalidades (strikes), o sistema reduz conflitos operacionais, evita exclusões acidentais de salas com histórico ativo e diminui a taxa de no-show.
### 2.3 Sistemas Relacionados e Escopo

**Sistemas Envolvidos**

API Central (Node.js + Express): Orquestra regras de negócio, validações de horário/recursos/exceções, controle de strikes, cálculo de cronogramas (diário e por período) e comunicação com serviços externos.Front-end Web (React + Vite): Dashboard com visão diária, semanal e mensal, seletor de data customizado com destaque visual para finais de semana e feriados, painel de agendamentos com paginação, gerenciamento administrativo de salas e gestão de perfil.Supabase (PostgreSQL + GoTrue Auth): Plataforma BaaS responsável pela persistência relacional em nuvem, integridade referencial, políticas de segurança (RLS), triggers de sincronização de usuários e autenticação JWT (incluindo recuperação e redefinição de senha).Google Calendar API (v3 — OAuth 2.0): Serviço externo acionado com os tokens individuais do usuário autenticado para criação (insert), atualização (patch) e remoção (delete) de eventos em sua agenda pessoal.
**Escopo Negativo**

Gestão Financeira: Não há tarifação ou cobrança financeira pelo uso das salas.Controle de Estoque Consumível: O sistema controla a declaração dos equipamentos fixos cadastrados em cada sala, sem gerenciamento de almoxarifado ou baixa de insumos.
## 3. Requisitos Funcionais

IDDescriçãoPrioridadeRF001Consulta de Disponibilidade (30 Dias) e Listagem Geral: Listar reservas ativas dos próximos 30 dias (/disponibilidade) e o histórico formatado de reservas (/reservas) com sala, categoria, responsável e itens declarados.EssencialRF002Criação de Reserva e Sincronização OAuth2: Validar sala ativa, declaração obrigatória de equipamentos, bloqueio de finais de semana/feriados, limite de strikes e conflitos; persistir no Supabase e sincronizar com o Google Calendar do usuário quando ativo, registrando em eventos_sincronizados.EssencialRF003Atualização de Reserva: Permitir ao dono da reserva ou administrador alterar sala, título, descrição, itens e horários, revalidando regras de data/conflito e atualizando o evento via PATCH no Google Calendar.ImportanteRF004Cancelamento e Exclusão (Soft e Hard Delete): Permitir cancelamento lógico (PATCH /:id/cancelar alterando status para CANCELADO) ou exclusão definitiva (DELETE /:id), removendo o evento correspondente no Google Calendar e atualizando o histórico de sincronização.EssencialRF005Validação de Conflitos, Finais de Semana e Bloqueios: Impedir sobreposição de horários (inicio < novoFim e fim > novoInicio), agendamentos aos sábados/domingos e reservas durante feriados ou manutenções cadastradas em bloqueios_excecoes.EssencialRF006Listagem e Gestão de Salas: Listar, cadastrar, editar e gerenciar salas com nome, categoria, capacidade, status (ativa) e lista normalizada de recursos.EssencialRF007Exclusão Segura de Salas: Remover salas pelo ID (restrito a ADMIN), bloqueando a exclusão caso existam reservas vinculadas (tratamento de Foreign Key Constraint 23503).ImportanteRF008Cronograma Diário e Por Período (Semana/Mês): Cruzar horarios_funcionamento, reservas e bloqueios_excecoes para gerar grade horária por blocos de 1 hora com taxa percentual de ocupação (/cronograma) e visão agrupada por dia para semana e mês (/cronograma-periodo).ImportanteRF009Autenticação Completa e Gestão de Perfil: Suportar cadastro (signup), login (login), sessão atual (me), recuperação de senha por e-mail (forgot-password), redefinição (reset-password), edição de nome, troca de senha e exclusão definitiva da conta com limpeza em cascata.EssencialRF010Integração Individual com Google Calendar: Gerar URL de consentimento OAuth 2.0 (/google/auth-url), processar callback salvando tokens no perfil do usuário (/google/callback), exibir indicador visual no Header e permitir desconexão (/google/desconectar).ImportanteRF011Feedback Pós-Uso e Controle de Strikes: Identificar reservas pendentes de avaliação pós-uso (/pendentes-feedback) e contabilizar strikes ativos, bloqueando novas reservas para usuários não-admin que atingirem 3 strikes ativos ou estiverem com bloqueado_reservas = true.Importante
## 4. Requisitos Não Funcionais

CategoriaIDDescriçãoDesempenhoRNF-DE01Tempo de Resposta e Paralelismo: Consultas compostas (cronograma diário, cronograma por período e carregamento inicial do dashboard) utilizam Promise.all para responder de forma ágil.ArquiteturaRNF-AR01Persistência Relacional em Nuvem: PostgreSQL gerenciado pelo Supabase com chaves estrangeiras, triggers automáticas (on_auth_user_created) e consultas otimizadas por intervalo temporal.SegurançaRNF-SE01Isolamento de Credenciais, JWT e RLS: Chaves service_role, segredos OAuth2 do Google e tokens de acesso/refresh são manipulados exclusivamente no backend, com rotas protegidas por authMiddleware e controle de papel (ADMIN / USER).ConfiabilidadeRNF-CF01Resiliência na Sincronização Externa: Falhas pontuais na API do Google Calendar são isoladas em try/catch e registradas com status_sync = 'ERRO' em eventos_sincronizados, evitando indisponibilidade no agendamento local.UsabilidadeRNF-US01Interface Adaptativa e Feedback Claro: Suporte a temas Light/Dark, seletor de data customizado, toggle de visibilidade de senha (Eye/EyeOff), indicador de status do Google Calendar no cabeçalho e mensagens amigáveis para cada regra de negócio.
## 5. Engenharia de Software e Arquitetura (Fluxos)

1. /api/auth/* — Autenticação, Recuperação e PerfilFluxo:POST /api/auth/signup cria o usuário via supabase.auth.admin.createUser (e-mail já confirmado) e sincroniza a linha em public.users (também garantida pela trigger on_auth_user_created).POST /api/auth/login valida credenciais, garante a existência do perfil em public.users via upsert, consulta strikes ativos e retorna o token JWT e o objeto user.GET /api/auth/me retorna o estado atualizado do usuário autenticado (incluindo googleCalendarAtivo e strikesAtivos).POST /api/auth/forgot-password e POST /api/auth/reset-password conduzem a recuperação e redefinição de senha via link enviado ao front-end.PUT /api/auth/profile, PUT /api/auth/password e DELETE /api/auth/account permitem atualizar o nome (mantendo e-mail e cargo protegidos), alterar senha e excluir a conta limpando vínculos (google_tokens, strikes, feedbacks_reservas, reservas, public.users e auth.users).

2. /api/google/* — Conexão OAuth 2.0 com Google CalendarFluxo:GET /api/google/auth-url gera a URL oficial de autorização OAuth 2.0 do Google associada ao userId autenticado (state).GET /api/google/callback troca o code pelos tokens (access_token, refresh_token, expiry), grava em public.users ativando google_calendar_ativo = true e redireciona para o FRONTEND_URL com ?google=connected.DELETE /api/google/desconectar remove os tokens e desativa google_calendar_ativo.

3. /api/salas — Gestão do Catálogo de SalasFluxo: Gerencia salas com nome, categoria, capacidade, recursos (array normalizado) e ativa. Na exclusão (DELETE /api/salas/:id), intercepta violações de integridade referencial (code: 23503) quando há reservas associadas.

4. /api/reservas/cronograma e /api/reservas/cronograma-periodo — Agenda e OcupaçãoFluxo:GET /api/reservas/cronograma?data=YYYY-MM-DD cruza horarios_funcionamento, reservas e bloqueios_excecoes, dividindo o expediente em blocos de 1 hora (🟢 Livre, 🔴 Ocupado ou ⛔ Bloqueado) e calculando taxaOcupacaoPercentual.GET /api/reservas/cronograma-periodo?inicio=YYYY-MM-DD&fim=YYYY-MM-DD agrupa reservas e bloqueios por dia para alimentar as abas Semana, Mês e o calendário customizado.

5. POST /api/reservas — Criação Validada e SincronizadaFluxo:Valida campos obrigatórios, declaração de ao menos um item em itensDeclarados, ordem cronológica (fim > inicio) e bloqueia sábados e domingos no fuso America/Fortaleza.Verifica se o usuário (não-admin) está bloqueado ou possui >= 3 strikes ativos (403 Forbidden).Valida se a sala existe (404), está ativa (400) e se todos os itens declarados pertencem a sala.recursos ou são 'Apenas espaço físico / mesas' (400).Checa bloqueios_excecoes (409 Conflict) e conflitos de horário (409 Conflict).Persiste a reserva como PENDENTE, sincroniza o evento no Google Calendar do usuário (se conectado) registrando em eventos_sincronizados, e confirma a reserva (CONFIRMADO), retornando 201 Created.

6. PUT /api/reservas/:id, PATCH /api/reservas/:id/cancelar e DELETE /api/reservas/:idFluxo: Validam se o requisitante é o dono da reserva ou ADMIN (403 Forbidden caso contrário). No PUT, revalidam fim de semana, bloqueios e conflitos e executam events.patch no Google Calendar. No PATCH /cancelar (Soft-Delete) e DELETE (Hard-Delete), removem o evento da agenda Google do responsável e atualizam/excluem o registro no Supabase.
## 6. Modelagem do Banco de Dados

O banco de dados utiliza PostgreSQL no Supabase, estruturado em oito entidades relacionais para suportar usuários, catálogo de salas, expedientes, reservas, exceções/feriados, sincronização com Google Calendar, feedbacks e controle de strikes:
### 6.1 Tabela: public.usersColunaTipoRestriçõesDescriçãoidUUIDPK, FK (auth.users.id)ID sincronizado automaticamente via trigger on_auth_user_created.emailTEXTNOT NULLE-mail institucional/pessoal do usuário.nomeTEXTNullableNome completo do usuário.roleTEXTNOT NULL, Default 'USER'Perfil de acesso no backend (USER ou ADMIN).google_calendar_ativoBOOLEANNOT NULL, Default falseIndica se o usuário conectou sua agenda Google.google_access_tokenTEXTNullableToken OAuth 2.0 de acesso à Google Calendar API.google_refresh_tokenTEXTNullableToken OAuth 2.0 para renovação automática de sessão Google.google_token_expiryTIMESTAMPTZNullableData/hora de expiração do token de acesso Google.bloqueado_reservasBOOLEANNOT NULL, Default falseBloqueio manual/administrativo para novas reservas.createdAtTIMESTAMPTZDefault NOW()Data/hora de criação do perfil.
### 6.2 Tabela: public.salasColunaTipoRestriçõesDescriçãoidBIGINTPK, IdentityIdentificador único da sala.nomeTEXTNOT NULLNome da sala ou laboratório (ex: "Sala de Reunião Alpha").categoriaTEXTNullableClassificação do espaço (ex: Laboratório, Auditório, Reunião).capacidadeINTEGERNOT NULL, > 0Lotação máxima permitida.recursosTEXT[]Default {}Lista normalizada de equipamentos disponíveis na sala.ativaBOOLEANDefault TRUEIndica se a sala está habilitada para agendamentos.criadoEmTIMESTAMPTZDefault NOW()Data/hora de cadastro da sala.
### 6.3 Tabela: public.horarios_funcionamentoColunaTipoRestriçõesDescriçãoidBIGINTPK, IdentityIdentificador único da regra de expediente.salaIdBIGINTFK (salas.id) CASCADESala à qual o expediente pertence.diaSemanaSMALLINTBETWEEN 0 AND 6Dia da semana (0 = Domingo ... 6 = Sábado).horaAberturaTIMEDefault '08:00:00'Horário de abertura da sala no dia.horaFechamentoTIMEDefault '18:00:00'Horário de fechamento da sala no dia.
### 6.4 Tabela: public.reservasColunaTipoRestriçõesDescriçãoidBIGINTPK, IdentityIdentificador único da reserva.salaIdBIGINTFK (salas.id) RESTRICTSala reservada (impede exclusão da sala com reservas vinculadas).userIdUUIDFK (public.users.id) SET NULLUsuário criador da reserva.emailResponsavelTEXTNOT NULLE-mail do responsável pelo agendamento.tituloTEXTNullableTítulo da atividade/reunião.descricaoTEXTNullableDescrição detalhada e resumo dos itens declarados.itens_declaradosTEXT[] / JSONBDefault {}Equipamentos declarados obrigatoriamente pelo solicitante.inicioTIMESTAMPTZNOT NULLData/hora de início em ISO 8601.fimTIMESTAMPTZNOT NULL, fim > inicioData/hora de término em ISO 8601.statusTEXTPENDENTE, CONFIRMADO, CANCELADOEstado atual da reserva.googleEventIdTEXTNullableID do evento criado no Google Calendar.feedback_enviadoBOOLEANDefault falseIndica se o feedback pós-uso já foi respondido.criadoEmTIMESTAMPTZDefault NOW()Timestamp de criação do registro.
### 6.5 Tabela: public.bloqueios_excecoesColunaTipoRestriçõesDescriçãoidBIGINTPK, IdentityIdentificador do bloqueio.salaIdBIGINTFK (salas.id), NullableSala específica bloqueada ou NULL para bloqueio global (ex: feriado nacional).tipoTEXTNOT NULLCategoria do bloqueio (ex: FERIADO, MANUTENCAO, EVENTO).motivoTEXTNullableJustificativa exibida ao usuário no cronograma e na tentativa de reserva.inicioTIMESTAMPTZNOT NULLInício da janela de bloqueio.fimTIMESTAMPTZNOT NULLTérmino da janela de bloqueio.
### 6.6 Tabela: public.eventos_sincronizadosColunaTipoRestriçõesDescriçãoidBIGINTPK, IdentityIdentificador do registro de sincronização.reserva_idBIGINTFK (reservas.id) CASCADEReserva vinculada ao evento externo.user_idUUIDFK (public.users.id) CASCADEUsuário dono da agenda Google sincronizada.google_event_idTEXTNOT NULLID do evento retornado pela Google Calendar API.google_calendar_idTEXTDefault 'primary'Agenda de destino no Google Calendar.status_syncTEXTSINCRONIZADO, ATUALIZADO, DELETADO, ERROEstado da última operação de sincronização.
### 6.7 Tabelas: public.feedbacks_reservas e public.strikespublic.feedbacks_reservas: Armazena as avaliações obrigatórias enviadas pelos usuários após o término da reserva (reservaId, userId, condições da sala/equipamentos e observações).public.strikes: Registra penalidades por no-show ou descumprimento de regras (userId, status como ATIVO ou ABONADO, motivo e data). Ao acumular 3 strikes ativos, o usuário é impedido de criar novas reservas até regularização.
## 7. Estratégia de Integração de Dados

Sincronização Individual via OAuth 2.0: Cada usuário autoriza sua própria conta Google. Os tokens são mantidos com segurança em public.users, renovados automaticamente pelo cliente OAuth2 da googleapis e auditados na tabela eventos_sincronizados.Sincronização Automática Auth ↔ Banco (on_auth_user_created): Uma trigger PostgreSQL com SECURITY DEFINER e um upsert de segurança no login/sessão garantem que todo usuário autenticado no Supabase Auth possua perfil consistente em public.users, prevenindo erros de chave estrangeira (23503).Padronização Temporal (ISO 8601 & Fuso America/Fortaleza): Todas as datas são persistidas em UTC/ISO 8601 (.toISOString()) e convertidas para o fuso -03:00 (America/Fortaleza) nas validações de dia da semana (bloqueio de sábado/domingo) e na montagem dos cronogramas.Sanitização e Validação em Camadas: Front-end e Controllers validam obrigatoriedade de equipamentos, intervalos horários, bloqueios de exceção, sobreposição de reservas e permissões (ADMIN vs. dono do recurso) antes de persistir dados.
## 8. Gestão de Riscos e Monitoramento

Isolamento de Falhas Externas (Google Calendar): Todas as chamadas à Google Calendar API (getCalendarClientParaUsuario, events.insert, events.patch, events.delete) são encapsuladas em blocos try/catch dedicados. Se o token expirar ou a API externa oscilar, a reserva no Supabase não é perdida e o status de sincronização é registrado como ERRO.Governança de Acesso (RLS + Service Role + Middleware): Políticas de Row Level Security protegem as tabelas no Supabase enquanto o backend atua como gateway autenticado via service_role, validando JWTs e permissões de dono/administrador em cada rota.Integridade na Exclusão de Contas e Salas: A exclusão de salas bloqueia remoções com reservas vinculadas (23503), enquanto a exclusão definitiva de conta realiza limpeza ordenada de google_tokens, strikes, feedbacks_reservas, reservas, public.users e auth.users.Observabilidade: Logs estruturados de erro nos controllers e monitoramento HTTP em tempo real via morgan('dev').
## 9. Plano de Implementação (Evolução Arquitetural)

### Checklist Completa de Funcionalidades Implementadas:

#### 🔐 Autenticação, Segurança e Perfil

- [x] Cadastro de usuários (POST /api/auth/signup) com seleção de perfil acadêmico (ALUNO, PROFESSOR, ADMIN).
- [x] Login com emissão de token JWT (POST /api/auth/login), opção "Lembrar último e-mail" e proteção de rotas privadas/admin no front-end.
- [x] Consulta de sessão ativa (GET /api/auth/me) com sincronização automática de perfil e contagem de strikes.
- [x] Fluxo completo de recuperação (POST /api/auth/forgot-password) e redefinição de senha (POST /api/auth/reset-password).
- [x] Página de Perfil com edição de nome (PUT /api/auth/profile), campos de e-mail/cargo protegidos contra edição e atualização de senha (PUT /api/auth/password).
- [x] Exclusão definitiva de conta (DELETE /api/auth/account) protegida por modal de confirmação e limpeza segura de vínculos.
- [x] Trigger PostgreSQL (on_auth_user_created) e políticas RLS no Supabase para sincronização entre auth.users e public.users.
#### 🏛️ Gestão de Salas e Recursos

- [x] Listagem, criação, edição e remoção de salas (/api/salas) com suporte a categoria, capacidade, status ativa e lista normalizada de recursos.
- [x] Bloqueio de exclusão de salas com reservas vinculadas (tratamento de Foreign Key 23503).
- [x] Gestão de expedientes por dia da semana (horarios_funcionamento) e exceções/feriados (bloqueios_excecoes).
#### 📅 Reservas, Cronograma e Regras de Negócio

- [x] Criação de reservas (POST /api/reservas) com declaração obrigatória de itens/equipamentos da sala ou "Apenas espaço físico / mesas".
- [x] Validação automática de conflito de horários (overlap), bloqueio de finais de semana (sábado e domingo) e bloqueio de feriados/exceções.
- [x] Atualização de reservas (PUT /api/reservas/:id), cancelamento lógico (PATCH /api/reservas/:id/cancelar) e exclusão definitiva (DELETE /api/reservas/:id) com controle de permissão (dono ou ADMIN).
- [x] Cronograma diário em blocos de 1 hora com cálculo de taxa de ocupação percentual (GET /api/reservas/cronograma).
- [x] Cronograma por período (GET /api/reservas/cronograma-periodo) alimentando as visualizações Dia, Semana e Mês.
- [x] Listagem geral formatada (GET /api/reservas) e disponibilidade dos próximos 30 dias (GET /api/reservas/disponibilidade).
- [x] Sistema de feedback obrigatório pós-uso (GET /api/reservas/pendentes-feedback e FeedbackObrigatorioModal) e bloqueio automático por acúmulo de strikes (limite de 3 strikes ativos).
#### 📆 Integração Google Calendar (OAuth 2.0)

- [x] Fluxo OAuth 2.0 individual por usuário (GET /api/google/auth-url, GET /api/google/callback, DELETE /api/google/desconectar).
- [x] Sincronização automática de criação, atualização e remoção de eventos na agenda pessoal do usuário com auditoria em eventos_sincronizados.
- [x] Indicador visual em tempo real no Header (Calendar ativo / Calendar off) refletindo o status da conexão.
#### 🎨 Interface Web (Front-end React)

- [x] Dashboard completo com KPIs, filtro "Todas as Reservas / Minhas Reservas", lista paginada de agendamentos e transições suaves entre rotas.
- [x] Seletor de data customizado (CalendarPicker) no Dashboard e no ReservaModal com destaque para finais de semana e feriados.
- [x] Componente reutilizável PasswordInput com ícone Eye/EyeOff (lucide-react) e suporte completo a temas Light / Dark.
### Próximos Passos (Roadmap Futuro):

- [ ] Webhooks Bidirecionais: Receber notificações push do Google Calendar quando um evento for editado diretamente pelo aplicativo do Google.
- [ ] Relatórios Exportáveis (PDF/CSV): Exportação de métricas mensais de ocupação por categoria de sala para a coordenação acadêmica.
- [ ] Containerização e Deploy Contínuo (Docker / CI-CD): Empacotamento da API e do front-end para publicação automatizada em nuvem.
