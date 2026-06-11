# Publicação no Render + Neon

## Arquivos já preparados

- [render.yaml](/d:/Pessoal/Estudo%20Programação/IA/Projetos/Cartola%20Copa%20do%20mundo/render.yaml)
- [prisma/schema.prisma](/d:/Pessoal/Estudo%20Programação/IA/Projetos/Cartola%20Copa%20do%20mundo/prisma/schema.prisma)
- [.env.example](/d:/Pessoal/Estudo%20Programação/IA/Projetos/Cartola%20Copa%20do%20mundo/.env.example)
- [docker-compose.yml](/d:/Pessoal/Estudo%20Programação/IA/Projetos/Cartola%20Copa%20do%20mundo/docker-compose.yml)

## Como vamos publicar

- Aplicação Node: `Render Web Service`
- Banco PostgreSQL: `Neon`
- Persistência do campeonato: `PostgreSQL`

## Configuração do Neon

No Neon, crie um projeto PostgreSQL e copie duas connection strings:

1. `Pooled connection`
Uso: aplicação em produção

2. `Direct connection`
Uso: comandos do Prisma

Exemplo:

```env
DATABASE_URL="postgresql://USER:PASSWORD@ep-xxx-pooler.REGION.aws.neon.tech/DBNAME?sslmode=require&channel_binding=require"
DIRECT_URL="postgresql://USER:PASSWORD@ep-xxx.REGION.aws.neon.tech/DBNAME?sslmode=require&channel_binding=require"
```

## Configuração do Render

O projeto já possui um `render.yaml` com:

- `runtime: node`
- `plan: free`
- `buildCommand: npm install && npm run build`
- `preDeployCommand: npm run db:deploy`
- `startCommand: npm start`
- `healthCheckPath: /api/health`

## Variáveis de ambiente no Render

Preencha estas variáveis:

```env
NODE_ENV=production
PORT=10000
CLIENT_ORIGIN=https://NOME-DO-SERVICO.onrender.com
JWT_SECRET=gerado automaticamente ou um valor seu
ADMIN_USERNAME=seu-usuario
ADMIN_PASSWORD=sua-senha
DATABASE_URL=pooled connection do Neon
DIRECT_URL=direct connection do Neon
```

## Fluxo exato do primeiro deploy

1. Subir o repositório com os arquivos atuais
2. Criar o banco no Neon
3. Copiar `DATABASE_URL` e `DIRECT_URL`
4. Criar o Web Service no Render usando o repositório
5. Confirmar que o Render leu o `render.yaml`
6. Preencher as variáveis de ambiente
7. Executar o primeiro deploy
8. Conferir se o healthcheck responde em `/api/health`
9. Fazer login no admin
10. Validar se os `48 participantes`, `72 jogos` e o estado atual do campeonato estão corretos

## Importação do estado atual do campeonato

Na primeira inicialização com banco vazio, a aplicação faz o seguinte:

- se existir `data/database.json`, importa esse snapshot para o banco
- se não existir, cria a competição do zero usando `src/shared/world-cup.ts`

Para o primeiro deploy real, a recomendação é:

- manter `data/database.json` no projeto até confirmar que o banco recebeu os dados corretamente
- depois disso, o sistema passa a operar sobre PostgreSQL

## Checklist final de publicação

Antes de publicar:

1. `npm run build`
2. Confirmar que `render.yaml` está no repositório
3. Confirmar que o banco Neon foi criado
4. Confirmar que `DATABASE_URL` é a connection string com `-pooler`
5. Confirmar que `DIRECT_URL` é a connection string sem `-pooler`
6. Definir `ADMIN_USERNAME` e `ADMIN_PASSWORD` reais
7. Definir `CLIENT_ORIGIN` com a URL pública do Render
8. Garantir que `JWT_SECRET` não seja o valor padrão

Depois do deploy:

1. Abrir `/api/health`
2. Abrir a home pública
3. Testar login admin
4. Testar listagem de participantes
5. Testar tela de jogos
6. Conferir se os resultados já lançados foram preservados
7. Conferir geração do mata-mata somente quando os grupos estiverem completos

## Comandos locais úteis

Banco local em Docker:

```bash
npm run db:start
npm run db:push
npm run dev
```

Parar banco local:

```bash
npm run db:stop
```

Build final:

```bash
npm run build
```
