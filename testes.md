# 🧪 Protocolo de Testes da API (Postman)

Este documento estabelece o roteiro sequencial de validação de ponta a ponta (E2E) da API **CampusSpace**, cobrindo autenticação e gestão de perfil no **Supabase Auth**, conexão **OAuth 2.0 com Google Calendar**, CRUD de **Salas**, criação de **Reservas com declaração de equipamentos**, validação de **finais de semana / conflitos (Overlap)**, cálculo de **Cronograma Diário e Por Período**, remarcação, cancelamento, exclusão definitiva e exclusão de conta.

> **Dica no Postman:** Crie uma variável de ambiente `{{baseUrl}}` = `http://localhost:3000/api` e `{{token}}` (preenchida automaticamente após o **Caso de Teste 02**). Em todas as rotas protegidas, configure **Authorization → Bearer Token → `{{token}}`**.

---

### **Caso de Teste 01: Cadastro de Usuário Administrador (Sign Up)**

- **Objetivo:** Validar a criação de conta no Supabase Auth e a sincronização automática em `public.users`.
- **Requisição:** `POST {{baseUrl}}/auth/signup`
- **Header:** `Content-Type: application/json`
- **Payload (JSON):**
```json
{
  "nome": "Fabrício Admin",
  "email": "admin.teste@universidade.edu.br",
  "password": "senhaSegura123",
  "role": "ADMIN",
  "tipoPerfil": "ADMIN"
}
```
- **Resultado Esperado (`201 Created`):**
```json
{
  "sucesso": true,
  "message": "Usuário criado com sucesso!",
  "user": {
    "id": "uuid-gerado...",
    "email": "admin.teste@universidade.edu.br",
    "nome": "Fabrício Admin",
    "role": "ADMIN",
    "googleCalendarAtivo": false,
    "bloqueadoReservas": false,
    "strikesAtivos": 0
  }
}
```

---

### **Caso de Teste 02: Login e Emissão de JWT**

- **Objetivo:** Autenticar o usuário e obter o token Bearer para as requisições seguintes.
- **Requisição:** `POST {{baseUrl}}/auth/login`
- **Header:** `Content-Type: application/json`
- **Payload (JSON):**
```json
{
  "email": "admin.teste@universidade.edu.br",
  "password": "senhaSegura123"
}
```
- **Resultado Esperado (`200 OK`):**
```json
{
  "sucesso": true,
  "message": "Login realizado com sucesso!",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid-gerado...",
    "email": "admin.teste@universidade.edu.br",
    "nome": "Fabrício Admin",
    "role": "ADMIN",
    "googleCalendarAtivo": false,
    "bloqueadoReservas": false,
    "strikesAtivos": 0
  }
}
```

---

### **Caso de Teste 03: Consulta de Sessão (`Me`) e Edição de Perfil**

- **Objetivo:** Validar o middleware JWT (`authMiddleware`), retorno do perfil atual e atualização de nome.
- **Requisição 1:** `GET {{baseUrl}}/auth/me` *(Bearer Token)*
- **Requisição 2:** `PUT {{baseUrl}}/auth/profile` *(Bearer Token)*
- **Payload da Requisição 2 (JSON):**
```json
{
  "nome": "Fabrício Nascimento"
}
```
- **Resultado Esperado na Requisição 2 (`200 OK`):**
```json
{
  "sucesso": true,
  "mensagem": "Perfil atualizado com sucesso!",
  "user": {
    "id": "uuid-gerado...",
    "nome": "Fabrício Nascimento",
    "email": "admin.teste@universidade.edu.br",
    "role": "ADMIN"
  }
}
```

---

### **Caso de Teste 04: Geração da URL OAuth 2.0 do Google Calendar**

- **Objetivo:** Verificar se o backend gera corretamente a URL de consentimento OAuth 2.0 para o usuário autenticado.
- **Requisição:** `GET {{baseUrl}}/google/auth-url` *(Bearer Token)*
- **Resultado Esperado (`200 OK`):**
```json
{
  "url": "https://accounts.google.com/o/oauth2/v2/auth?access_type=offline&scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fcalendar.events..."
}
```
- *(Opcional)* Abrir a URL retornada no navegador para concluir a autorização e verificar `googleCalendarAtivo: true` em `GET {{baseUrl}}/auth/me`.

---

### **Caso de Teste 05: Cadastro e Listagem de Salas com Recursos**

- **Objetivo:** Criar uma sala com categoria e lista de equipamentos e confirmar sua listagem no banco.
- **Requisição 1 (Criar):** `POST {{baseUrl}}/salas` *(Bearer Token — ADMIN)*
- **Payload (JSON):**
```json
{
  "nome": "Laboratório de IA - LIA",
  "categoria": "Laboratório",
  "capacidade": 45,
  "recursos": ["Projetor 4K", "Estações GPU", "Quadro Branco"]
}
```
- **Resultado Esperado (`201 Created`):** Sala persistida com ID retornado (ex.: `id: 10`).
- **Requisição 2 (Listar):** `GET {{baseUrl}}/salas` *(Bearer Token)*
- **Resultado Esperado (`200 OK`):** Lista contendo a sala recém-criada com o array `recursos` preenchido.

---

### **Caso de Teste 06: Validações de Bloqueio na Criação de Reserva (Cenários de Erro)**

- **Objetivo:** Garantir que as regras de negócio barrem requisições inválidas antes de gravar no banco.

#### 6.1 Sem itens declarados (`400 Bad Request`):
- **Requisição:** `POST {{baseUrl}}/reservas` *(Bearer Token)*
- **Payload:**
```json
{
  "salaId": 1,
  "inicio": "2026-12-03T09:00:00-03:00",
  "fim": "2026-12-03T11:00:00-03:00",
  "titulo": "Teste Sem Equipamento",
  "itensDeclarados": []
}
```
- **Resultado Esperado (`400 Bad Request`):**
```json
{
  "erro": "É obrigatório declarar ao menos um equipamento ou item que pretende utilizar no espaço."
}
```

#### 6.2 Agendamento em Fim de Semana (`400 Bad Request`):
- **Requisição:** `POST {{baseUrl}}/reservas` *(Bearer Token)*
- **Payload (Sábado, `2026-12-05`):**
```json
{
  "salaId": 1,
  "inicio": "2026-12-05T09:00:00-03:00",
  "fim": "2026-12-05T11:00:00-03:00",
  "titulo": "Teste Sábado",
  "itensDeclarados": ["Apenas espaço físico / mesas"]
}
```
- **Resultado Esperado (`400 Bad Request`):**
```json
{
  "erro": "Não é possível realizar agendamentos aos sábados e domingos."
}
```

---

### **Caso de Teste 07: Criação de Reserva Válida (Supabase + Google Calendar)**

- **Objetivo:** Criar uma reserva válida em dia útil com itens declarados e sincronizar com o Google Calendar (caso conectado).
- **Requisição:** `POST {{baseUrl}}/reservas` *(Bearer Token)*
- **Payload (JSON):**
```json
{
  "salaId": 1,
  "inicio": "2026-12-03T09:00:00-03:00",
  "fim": "2026-12-03T11:00:00-03:00",
  "titulo": "Seminário de Arquitetura de Software",
  "descricao": "Apresentação final da Sprint 2",
  "itensDeclarados": ["Apenas espaço físico / mesas"]
}
```
- **Resultado Esperado (`201 Created`):**
```json
{
  "sucesso": true,
  "mensagem": "Reserva criada com sucesso!",
  "reservaId": 15,
  "itensDeclarados": ["Apenas espaço físico / mesas"],
  "sincronizadoGoogle": true,
  "googleEventId": "evento_id_google_ou_null"
}
```

---

### **Caso de Teste 08: Bloqueio de Conflito de Horário (Overlap)**

- **Objetivo:** Tentar agendar na mesma sala (`salaId: 1`) em horário parcialmente sobreposto ao Caso 07 (`10:00` às `12:00`).
- **Requisição:** `POST {{baseUrl}}/reservas` *(Bearer Token)*
- **Payload (JSON):**
```json
{
  "salaId": 1,
  "inicio": "2026-12-03T10:00:00-03:00",
  "fim": "2026-12-03T12:00:00-03:00",
  "titulo": "Reunião Conflitante",
  "itensDeclarados": ["Apenas espaço físico / mesas"]
}
```
- **Resultado Esperado (`409 Conflict`):**
```json
{
  "erro": "Conflito de horário: Sala já ocupada."
}
```

---

### **Caso de Teste 09: Consulta de Cronograma Diário e Por Período**

- **Objetivo:** Validar a grade de horários por blocos de 1 hora, a taxa de ocupação do dia e o agrupamento mensal.
- **Requisição 1 (Diário):** `GET {{baseUrl}}/reservas/cronograma?data=2026-12-03` *(Bearer Token)*
- **Resultado Esperado (`200 OK`):** JSON com `salas[]`, `metricas.taxaOcupacaoPercentual` maior que `0` para a sala `1` e blocos `09:00 - 10:00` e `10:00 - 11:00` marcados como `🔴 Ocupado`.
- **Requisição 2 (Período/Mês):** `GET {{baseUrl}}/reservas/cronograma-periodo?inicio=2026-12-01&fim=2026-12-31` *(Bearer Token)*
- **Resultado Esperado (`200 OK`):** Objeto `dias["2026-12-03"]` contendo a reserva criada no Caso 07 e eventuais bloqueios/feriados do mês.

---

### **Caso de Teste 10: Remarcação de Reserva (`PUT`)**

- **Objetivo:** Alterar horário e título da reserva criada no Caso 07 (substitua `15` pelo `reservaId` retornado).
- **Requisição:** `PUT {{baseUrl}}/reservas/15` *(Bearer Token)*
- **Payload (JSON):**
```json
{
  "salaId": 1,
  "inicio": "2026-12-03T14:00:00-03:00",
  "fim": "2026-12-03T16:00:00-03:00",
  "titulo": "Seminário de Arquitetura - Turno Tarde"
}
```
- **Resultado Esperado (`200 OK`):**
```json
{
  "sucesso": true,
  "mensagem": "Reserva atualizada."
}
```

---

### **Caso de Teste 11: Cancelamento Lógico (`PATCH`) e Exclusão Definitiva (`DELETE`)**

- **Objetivo:** Validar a remoção do evento no Google Calendar e a baixa no banco em ambos os modos.

#### 11.1 Cancelamento Lógico (Soft-Delete):
- **Requisição:** `PATCH {{baseUrl}}/reservas/15/cancelar` *(Bearer Token)*
- **Resultado Esperado (`200 OK`):**
```json
{
  "sucesso": true,
  "mensagem": "Reserva cancelada."
}
```

#### 11.2 Exclusão Permanente (Hard-Delete):
- **Requisição:** `DELETE {{baseUrl}}/reservas/15` *(Bearer Token)*
- **Resultado Esperado (`200 OK`):**
```json
{
  "sucesso": true,
  "mensagem": "Reserva deletada com sucesso!"
}
```

---

### **Caso de Teste 12: Limpeza de Recursos de Teste (Sala e Conta)**

- **Objetivo:** Confirmar a exclusão segura da sala sem dependências e o encerramento definitivo da conta de teste.
- **Requisição 1 (Deletar Sala criada no Caso 05):** `DELETE {{baseUrl}}/salas/10` *(Bearer Token — ADMIN)*
  - **Esperado (`200 OK`):** Sala removida com sucesso.
- **Requisição 2 (Verificar Disponibilidade):** `GET {{baseUrl}}/reservas/disponibilidade` *(Bearer Token)*
  - **Esperado (`200 OK`):** A reserva `15` não aparece mais em `proximosAgendamentos`.
- **Requisição 3 (Excluir Conta de Teste):** `DELETE {{baseUrl}}/auth/account` *(Bearer Token)*
  - **Esperado (`200 OK`):**
```json
{
  "sucesso": true,
  "mensagem": "Conta excluída permanentemente."
}
```