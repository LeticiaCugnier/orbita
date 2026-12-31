# Publicar o Órbita sem o Manus

Login e-mail/senha próprio, banco MySQL gratuito na nuvem (TiDB Cloud
Serverless) e hospedagem Node gratuita (Render). Segredos nunca vão para o
GitHub nem para o chat: só no painel de cada serviço / canal seguro.

## Começo — preparar as contas

- Criar conta gratuita no **TiDB Cloud** e um cluster **Serverless** (grátis).
- No cluster, criar o banco `orbita` e copiar a **connection string** MySQL.
  Ela vira a variável `DATABASE_URL` (incluir o parâmetro de SSL que o
  TiDB mostrar, ex.: `?ssl={"rejectUnauthorized":true}`).
- Gerar um `JWT_SECRET` longo e aleatório (ex.: gerador de senhas, 48+ caracteres).
- Criar conta gratuita no **Render** e ligar a conta do GitHub.

## Meio — subir o site

- Enviar esta branch para o GitHub (push) — sem `.env`, sem `local.db`
  (já estão no `.gitignore`).
- No Render: **New → Blueprint**, escolher o repositório `orbita`.
  O `render.yaml` já define build, start e variáveis.
- Preencher no painel do Render as variáveis sem valor no arquivo:
  - `DATABASE_URL` — connection string do TiDB.
  - `JWT_SECRET` — o segredo gerado.
  - Já vêm prontas: `NODE_ENV=production`, `AUTH_MODE=email`,
    `VITE_AUTH_MODE=email`, `NODE_VERSION=22`. `PORT` o Render injeta.
- Deploy: o build roda `npm ci && npm run build`; a subida roda
  `npm run db:migrate && npm start` (migrações idempotentes, criam as
  tabelas na primeira vez, incluindo a coluna de senha).

## Fim — primeiro acesso e conferência

- Abrir o endereço `https://<serviço>.onrender.com` e ir em **Entrar**.
- **Criar conta** com nome, e-mail e senha (mínimo 6 caracteres) — essa é a
  conta da designer; não existe usuário pré-criado.
- Criar um projeto de teste, sair, entrar de novo e confirmar que ele
  continua lá (prova login + banco).
- Observações honestas:
  - Plano free do Render "dorme" sem uso: a primeira abertura pode demorar.
  - IA de briefing e upload de arquivos (S3) continuam dependendo de
    configuração própria; login, projetos, contratos, orçamentos e
    aprovações funcionam sem o Manus.
  - Trocar `JWT_SECRET` desloga todo mundo (sessões antigas invalidam).

## Comandos úteis

- Build: `npm run build` · Start produção: `npm start`
- Migração manual: `DATABASE_URL=... npm run db:migrate`
- Teste local sem nuvem: `npm run dev:local` (SQLite + e-mail/senha)
- Checagem de tipos: `npm run check`
