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

1. **Primeiro acesso por link mágico**: cada pessoa recebe um link de uso único (vale 30 dias). Ao abrir e clicar em **Entrar**, ela cria uma senha simples (mínimo 4 caracteres) e preenche suas informações. Depois entra com `nome.sobrenome` e a senha. Esqueceu a senha? O admin gera um link novo.
2. **Painel admin** (`/admin`):
   - **Participantes**: cole um nome completo por linha. O sistema cria o usuário (`primeironome.ultimosobrenome`, sem acentos) e o link de acesso, e mostra **um bloco por pessoa com botão Copiar**, com a mensagem pronta para mandar no WhatsApp. Também dá para gerar um novo link, tornar admin ou excluir. A coluna Situação mostra quem ainda não acessou.
   - **Rodadas**: crie a rodada (ex.: "Natal 2026"), escolha quem participa e em qual grupo (A, B ou Neutro) e escreva as **anotações da rodada** (valor mínimo, data, local...). As anotações podem ser editadas a qualquer momento e aparecem para todos os participantes.
   - **Sorteio de teste**: quantas vezes quiser. Mostra os pares para o admin conferir e **não salva nada**.
   - **Sorteio OFICIAL**: pede confirmação (digitar `SORTEAR`), salva e trava a rodada. Como o admin também participa, **o painel não mostra os pares oficiais**, só quem já viu o resultado. Dá para cancelar o oficial se alguém foi esquecido.
3. Ao entrar, cada pessoa vai direto para a página da sua rodada (a mais recente com sorteio feito). Cada participante preenche **Minhas informações** (tamanho de camiseta, chinelo, tênis e gostos/sugestões de presente), entra no site e clica em **Revelar** para ver quem tirou, junto com as informações dessa pessoa e as anotações da rodada.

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
- `tests/credentials.test.ts`: geração de usuários, token do link mágico, regra de senha e texto para copiar.
- `tests/profile.test.ts`: validação das informações pessoais.
- `tests/service.test.ts`: link mágico (uso único, expiração, novo link), senha, perfil, anotações, cadastro, rodadas, sorteio de teste e oficial, usando um MongoDB em memória (`mongodb-memory-server` baixa o binário do MongoDB na primeira execução).

## Estrutura

```
src/lib/draw.ts         algoritmo do sorteio (puro, sem banco)
src/lib/credentials.ts  usuário nome.sobrenome, link mágico, regra de senha
src/lib/profile.ts      informações pessoais (tamanhos e sugestões)
src/lib/service.ts      regras de negócio com MongoDB
src/lib/session.ts      sessão em cookie assinado (JWT)
src/middleware.ts       protege as páginas (login / troca de senha / admin)
src/app/api/...         rotas da API
src/app/admin/...       painel do administrador
```
