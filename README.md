# 🎁 Amigo Secreto da Família

Sorteador de amigo secreto simples, feito com Next.js + MongoDB, para rodar na **Vercel** com **MongoDB Atlas (M0, gratuito)**.

## Regras do sorteio

Cada pessoa é colocada em um de três grupos:

| Grupo | Pode tirar |
|-------|-----------|
| **A** | pessoas do A ou Neutros |
| **B** | pessoas do B ou Neutros |
| **Neutro** | qualquer pessoa |

Além disso:
- ninguém tira a si mesmo;
- **sem pares recíprocos**: se a pessoa X tirou Y, Y não pode tirar X;
- cada pessoa dá e recebe exatamente um presente.

Se a divisão não permite um sorteio (por exemplo, alguém sozinho no grupo A com menos de 2 neutros), o sistema explica o motivo.

## Como funciona

1. **Login** com `nome.sobrenome` e senha. No primeiro acesso a pessoa é obrigada a criar uma senha nova.
2. **Painel admin** (`/admin`):
   - **Participantes**: cole um nome completo por linha. O sistema cria o usuário (`primeironome.ultimosobrenome`, sem acentos) e uma senha inicial (ex.: `tigre-4821`), e mostra um **texto pronto para copiar** e mandar no WhatsApp. Também dá para gerar nova senha, tornar admin ou excluir.
   - **Rodadas**: crie a rodada (ex.: "Natal 2026"), escolha quem participa e em qual grupo (A, B ou Neutro).
   - **Sorteio de teste**: quantas vezes quiser. Mostra os pares para o admin conferir e **não salva nada**.
   - **Sorteio OFICIAL**: pede confirmação (digitar `SORTEAR`), salva e trava a rodada. Como o admin também participa, **o painel não mostra os pares oficiais**, só quem já viu o resultado. Dá para cancelar o oficial se alguém foi esquecido.
3. Cada participante entra no site e clica em **Revelar** para ver quem tirou.

## Configuração

### 1. MongoDB Atlas (M0)
1. Crie um cluster gratuito M0 em https://cloud.mongodb.com.
2. Crie um usuário do banco (Database Access).
3. Em **Network Access**, libere `0.0.0.0/0` (a Vercel não tem IP fixo).
4. Copie a connection string (`mongodb+srv://...`).

### 2. Vercel
1. Importe este repositório na Vercel (framework: Next.js, sem alterar nada).
2. Em **Settings → Environment Variables**, configure:

| Variável | Descrição |
|----------|-----------|
| `MONGODB_URI` | connection string do Atlas |
| `MONGODB_DB` | (opcional) nome do banco, padrão `amigo-secreto` |
| `AUTH_SECRET` | texto aleatório longo — gere com `openssl rand -base64 32` |
| `ADMIN_USERNAME` | usuário do primeiro admin, ex.: `maria.silva` |
| `ADMIN_PASSWORD` | senha inicial do primeiro admin |
| `ADMIN_NAME` | nome que aparece para o admin, ex.: `Maria Silva` |

3. Faça o deploy.

### 3. Primeiro acesso
Entre no site com `ADMIN_USERNAME` / `ADMIN_PASSWORD`. Como o banco está vazio, esse usuário é criado automaticamente como **admin** (e participante). Você vai trocar a senha logo em seguida. Depois disso as variáveis `ADMIN_*` não são mais usadas (pode até apagá-las).

## Desenvolvimento

```bash
npm install
cp .env.example .env.local   # preencha os valores
npm run dev                  # http://localhost:3000
```

### Testes

```bash
npm test
```

- `tests/draw.test.ts`: algoritmo do sorteio, com milhares de sorteios aleatórios conferindo todas as regras e comparação com força bruta para todas as divisões de até 7 pessoas.
- `tests/credentials.test.ts`: geração de usuários, senhas e texto para copiar.
- `tests/service.test.ts`: login, troca de senha obrigatória, cadastro, rodadas, sorteio de teste e oficial, usando um MongoDB em memória (`mongodb-memory-server` baixa o binário do MongoDB na primeira execução).

## Estrutura

```
src/lib/draw.ts         algoritmo do sorteio (puro, sem banco)
src/lib/credentials.ts  usuário nome.sobrenome, senha inicial, texto de cópia
src/lib/service.ts      regras de negócio com MongoDB
src/lib/session.ts      sessão em cookie assinado (JWT)
src/middleware.ts       protege as páginas (login / troca de senha / admin)
src/app/api/...         rotas da API
src/app/admin/...       painel do administrador
```
