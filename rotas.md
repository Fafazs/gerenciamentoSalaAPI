# 🛣️ Documentação de Rotas da API (`/api`)

URL Base Local: `http://localhost:3000/api`

> **Autenticação:** Rotas marcadas com 🔒 exigem o header:
> `Authorization: Bearer <token_jwt>`

---

## 🔐 1. Autenticação e Perfil de Usuários (`/api/auth`)

### 1.1 Cadastrar Usuário (Sign Up)
- **Método:** `POST`
- **URL:** `http://localhost:3000/api/auth/signup`
- **Header:** `Content-Type: application/json`
- **Body (JSON):**
```json
{
  "nome": "Fabrício Nascimento",
  "email": "usuario@universidade.edu.br",
  "password": "senhaSegura123",
  "role": "USER",
  "tipoPerfil": "ALUNO"
}
```

- **Descrição:** Cria o usuário no Supabase Auth com confirmação automática e persiste o perfil na tabela `public.users` (`role`: `USER` ou `ADMIN`). Retorna `201 Created`.

### 1.2 Realizar Login

- **Método:** `POST`
- **URL:** `http://localhost:3000/api/auth/login`
- **Header:** `Content-Type: application/json`
- **Body (JSON):**
```json
{
  "email": "usuario@universidade.edu.br",
  "password": "senhaSegura123"
}
```

- **Descrição:** Autentica as credenciais no Supabase, sincroniza o perfil em `public.users` caso ausente e retorna `200 OK` com `token` JWT e objeto `user` (`id`, `email`, `nome`, `role`, `googleCalendarAtivo`, `bloqueadoReservas`, `strikesAtivos`).

### 1.3 Consultar Usuário Autenticado (`Me`) 🔒

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/auth/me`
- **Descrição:** Retorna os dados atualizados do usuário autenticado, incluindo status do Google Calendar e contagem de strikes ativos (`200 OK`).

### 1.4 Solicitar Recuperação de Senha

- **Método:** `POST`
- **URL:** `http://localhost:3000/api/auth/forgot-password`
- **Body (JSON):**
```json
{
  "email": "usuario@universidade.edu.br"
}
```

- **Descrição:** Envia um link de recuperação de senha para o e-mail informado apontando para `${FRONTEND_URL}/reset-password`.

### 1.5 Redefinir Senha com Token de Recuperação

- **Método:** `POST`
- **URL:** `http://localhost:3000/api/auth/reset-password`
- **Body (JSON):**
```json
{
  "accessToken": "token_recebido_na_url_do_email",
  "password": "novaSenhaSegura123"
}
```

- **Descrição:** Valida o token de recuperação no Supabase Auth e define a nova senha do usuário (`200 OK`).

### 1.6 Atualizar Nome do Perfil 🔒

- **Método:** `PUT`
- **URL:** `http://localhost:3000/api/auth/profile`
- **Body (JSON):**
```json
{
  "nome": "Fabrício N. Moreira"
}
```

- **Descrição:** Atualiza apenas o nome do usuário em `public.users` e nos metadados do Supabase Auth (e-mail e cargo permanecem inalterados).

### 1.7 Atualizar Senha Logado 🔒

- **Método:** `PUT`
- **URL:** `http://localhost:3000/api/auth/password`
- **Body (JSON):**
```json
{
  "password": "novaSenhaLogado123"
}
```

- **Descrição:** Altera a senha do usuário autenticado (mínimo de 6 caracteres).

### 1.8 Excluir Conta Permanentemente 🔒

- **Método:** `DELETE`
- **URL:** `http://localhost:3000/api/auth/account`
- **Descrição:** Remove os vínculos do usuário (`google_tokens`, `strikes`, `feedbacks_reservas`, `reservas`), deleta o perfil em `public.users` e remove a conta definitivamente no Supabase Auth (`200 OK`).

## 📆 2. Integração Google Calendar OAuth 2.0 (`/api/google`)

### 2.1 Gerar URL de Autorização do Google 🔒

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/google/auth-url`
- **Descrição:** Retorna `{ "url": "https://accounts.google.com/o/oauth2/v2/auth?..." }` para redirecionar o usuário à tela de consentimento do Google Calendar.

### 2.2 Callback OAuth 2.0 do Google

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/google/callback?code=...&state=...`
- **Descrição:** Rota chamada automaticamente pelo Google após consentimento. Salva `google_access_token`, `google_refresh_token`, `google_token_expiry` e ativa `google_calendar_ativo = true` em `public.users`, redirecionando para `${FRONTEND_URL}/?google=connected`.

### 2.3 Desconectar Google Calendar 🔒

- **Método:** `DELETE`
- **URL:** `http://localhost:3000/api/google/desconectar`
- **Descrição:** Limpa os tokens OAuth do usuário e define `google_calendar_ativo = false` (`200 OK`).

## 🏛️ 3. Gerenciamento de Salas (`/api/salas`)

### 3.1 Listar Salas 🔒

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/salas`
- **Descrição:** Retorna todas as salas cadastradas no Supabase ordenadas por `id`, incluindo `categoria`, `capacidade`, `recursos` e `ativa`.

### 3.2 Criar Sala (Apenas `ADMIN`) 🔒

- **Método:** `POST`
- **URL:** `http://localhost:3000/api/salas`
- **Body (JSON):**
```json
{
  "nome": "Laboratório de Redes - Bloco B",
  "categoria": "Laboratório",
  "capacidade": 40,
  "recursos": ["Projetor 4K", "Computadores", "Quadro Branco", "Ar-condicionado"]
}
```

- **Descrição:** Cadastra uma nova sala com recursos normalizados validando nome e capacidade maior que zero. Retorna `201 Created`.

### 3.3 Atualizar Sala (Apenas `ADMIN`) 🔒

- **Método:** `PUT`
- **URL:** `http://localhost:3000/api/salas/:id`
- **Body (JSON):**
```json
{
  "nome": "Laboratório de Redes - Bloco B (Reformado)",
  "categoria": "Laboratório",
  "capacidade": 45,
  "recursos": ["Projetor 4K", "Computadores", "Switch Gerenciável"],
  "ativa": true
}
```

- **Descrição:** Atualiza os dados, recursos ou status de ativação da sala (`200 OK`).

### 3.4 Deletar Sala (Apenas `ADMIN`) 🔒

- **Método:** `DELETE`
- **URL:** `http://localhost:3000/api/salas/:id`
- **Descrição:** Remove a sala pelo ID. Caso existam reservas vinculadas, bloqueia a exclusão (restrição `23503`) e retorna `400 Bad Request`.

## 📅 4. Reservas, Cronograma e Feedback (`/api/reservas`)

### 4.1 Listar Todas as Reservas 🔒

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/reservas`
- **Descrição:** Retorna todas as reservas formatadas em `resumo_reservas` com dados da sala, categoria, responsável, `itensDeclarados`, data/horário em `America/Fortaleza`, status e `googleEventId`.

### 4.2 Listar Disponibilidade (Próximos 30 Dias) 🔒

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/reservas/disponibilidade`
- **Descrição:** Lista todas as reservas ativas (`status != 'CANCELADO'`) dos próximos 30 dias em `proximosAgendamentos`.

### 4.3 Consultar Cronograma Diário e Taxa de Ocupação 🔒

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/reservas/cronograma?data=2026-12-02`
- **Query Params:** `data` (`YYYY-MM-DD`, opcional; padrão: hoje no fuso `-03:00`).
- **Descrição:** Cruza `horarios_funcionamento`, `reservas` e `bloqueios_excecoes`, retornando para cada sala a grade horária em blocos de 1 hora (`agenda`) e a `taxaOcupacaoPercentual`.

### 4.4 Consultar Cronograma por Período (Semana / Mês) 🔒

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/reservas/cronograma-periodo?inicio=2026-12-01&fim=2026-12-31`
- **Query Params (Obrigatórios):** `inicio` e `fim` no formato `YYYY-MM-DD`.
- **Descrição:** Retorna um mapa `dias` agrupando todas as reservas ativas e bloqueios (`FERIADO`, `MANUTENCAO`, etc.) dentro do intervalo informado.

### 4.5 Listar Reservas Pendentes de Feedback 🔒

- **Método:** `GET`
- **URL:** `http://localhost:3000/api/reservas/pendentes-feedback`
- **Descrição:** Retorna reservas concluídas do usuário autenticado que ainda exigem preenchimento do feedback pós-uso.

### 4.6 Criar Reserva (com Equipamentos e Sincronização Google) 🔒

- **Método:** `POST`
- **URL:** `http://localhost:3000/api/reservas`
- **Body (JSON):**
```json
{
  "salaId": 1,
  "inicio": "2026-12-02T14:00:00-03:00",
  "fim": "2026-12-02T16:00:00-03:00",
  "titulo": "Reunião de Alinhamento de Sprint",
  "descricao": "Revisão da arquitetura e entrega final",
  "itensDeclarados": ["Projetor 4K", "Apenas espaço físico / mesas"]
}
```

- **Comportamento Esperado:** Valida `itensDeclarados` obrigatórios, bloqueia sábados/domingos (`400`), bloqueia usuários com 3+ strikes (`403`), valida sala ativa (`400`/`404`), bloqueios de exceção (`409`) e conflito de horário (`409`). Salva no Supabase, sincroniza com o Google Calendar do usuário se ativo e retorna `201 Created`.

### 4.7 Atualizar / Remarcar Reserva 🔒

- **Método:** `PUT`
- **URL:** `http://localhost:3000/api/reservas/:id`
- **Body (JSON):**
```json
{
  "salaId": 1,
  "inicio": "2026-12-02T16:00:00-03:00",
  "fim": "2026-12-02T17:30:00-03:00",
  "titulo": "Reunião Remarcada para 16h",
  "itensDeclarados": ["Apenas espaço físico / mesas"]
}
```

- **Comportamento Esperado:** Valida permissão (dono ou `ADMIN`), fim de semana, bloqueios e conflitos (ignorando o próprio ID), atualiza o evento no Google Calendar via `PATCH` e atualiza no Supabase (`200 OK`).

### 4.8 Cancelar Reserva (Soft-Delete) 🔒

- **Método:** `PATCH`
- **URL:** `http://localhost:3000/api/reservas/:id/cancelar`
- **Comportamento Esperado:** Remove o evento da agenda Google do responsável (marca `DELETADO` em `eventos_sincronizados`) e atualiza `status` para `'CANCELADO'` no Supabase (`200 OK`).

### 4.9 Deletar Reserva Permanentemente (Hard-Delete) 🔒

- **Método:** `DELETE`
- **URL:** `http://localhost:3000/api/reservas/:id`
- **Comportamento Esperado:** Valida permissão (dono ou `ADMIN`), remove o evento do Google Calendar se existir e apaga definitivamente o registro da tabela `reservas` (`200 OK`).
