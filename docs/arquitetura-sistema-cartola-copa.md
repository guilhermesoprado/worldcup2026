# Arquitetura do Sistema - Interacao Champs 2026

## 1. Objetivo

Construir um sistema web para administrar e publicar a competicao do grupo de WhatsApp baseada na Copa do Mundo de 2026.

O sistema deve:

- permitir ao administrador cadastrar e editar participantes
- importar a lista inicial de participantes via CSV
- gerar automaticamente os confrontos com base na tabela oficial da Copa
- registrar a pontuacao de cada time por rodada
- calcular automaticamente empates, vitorias, derrotas e classificacao
- selecionar os classificados do mata-mata com base nas regras da Copa
- montar automaticamente o chaveamento ate a final
- disponibilizar area publica para consulta da tabela e dos jogos

## 2. Regras Oficiais do Projeto

### 2.1 Estrutura da competicao

- 48 times
- 12 grupos com 4 times cada
- cada time representa uma selecao real da Copa
- os grupos e confrontos da fase de grupos seguem exatamente a Copa do Mundo de 2026
- o mata-mata segue exatamente o chaveamento oficial da Copa do Mundo de 2026

### 2.2 Regra do resultado de cada jogo

O administrador informa apenas a pontuacao de cada time na rodada.

O sistema calcula o resultado da partida assim:

- se a diferenca absoluta entre as pontuacoes for menor ou igual a `5.00`, o resultado e empate
- se a diferenca for maior que `5.00`, vence quem tiver a maior pontuacao

### 2.3 Pontuacao na tabela

- vitoria: 3 pontos
- empate: 1 ponto
- derrota: 0 ponto

### 2.4 Criterios de desempate nos grupos

Ordem definida:

1. pontos
2. saldo de vitorias
3. pontuacao acumulada

Observacao:

- `saldo de vitorias` sera tratado como `vitorias - derrotas`
- se ainda houver empate apos os 3 criterios, o sistema deve sinalizar empate tecnico para decisao manual do administrador

### 2.5 Classificacao dos melhores terceiros

Ordem definida:

1. pontos
2. numero de vitorias
3. pontuacao acumulada

Se ainda houver empate apos os 3 criterios, o sistema deve permitir desempate manual pelo administrador.

## 3. Escopo Funcional

## 3.1 Painel administrativo

Area protegida por login, acessivel somente por um usuario administrador.

Funcionalidades:

- autenticar administrador
- visualizar resumo geral da competicao
- gerenciar participantes
- importar participantes por CSV
- registrar placares da rodada
- recalcular classificacoes
- acompanhar classificados e chaveamento
- ajustar manualmente desempates quando necessario

## 3.2 Area publica

Area sem login para consulta.

Funcionalidades:

- visualizar grupos e classificacao
- visualizar jogos da rodada atual
- visualizar resultados anteriores
- visualizar chaveamento do mata-mata

## 4. Telas do Sistema

## 4.1 Login do administrador

Objetivo:

- permitir acesso ao painel administrativo

Elementos:

- campo usuario
- campo senha
- botao entrar
- mensagem de erro

## 4.2 Dashboard administrativo

Objetivo:

- concentrar o estado atual da competicao

Blocos principais:

- cards com fase atual, rodada atual, total de times, jogos pendentes e jogos finalizados
- lista dos jogos da rodada atual
- visao resumida dos 12 grupos
- alerta de desempates manuais pendentes
- resumo dos classificados para o mata-mata

## 4.3 Tela de participantes

Objetivo:

- cadastrar, editar, excluir e importar os 48 times

Campos:

- nome do cartoleiro
- nome da selecao representada
- nome do time do Cartola
- grupo da Copa
- posicao da selecao dentro do grupo
- status ativo

Acoes:

- adicionar participante
- editar participante
- excluir participante
- importar CSV
- exportar CSV

## 4.4 Tela de jogos e rodadas

Objetivo:

- registrar pontuacoes e acompanhar calendario

Blocos:

- seletor de fase
- seletor de rodada
- lista de jogos da rodada
- formulario de lancamento de pontuacao
- status do jogo: pendente, finalizado, homologado

Acoes:

- salvar pontuacao
- recalcular jogo
- finalizar rodada

## 4.5 Tela de grupos e classificacao

Objetivo:

- exibir classificacao completa dos grupos

Por grupo, mostrar:

- posicao
- time
- selecao
- pontos
- jogos
- vitorias
- empates
- derrotas
- saldo de vitorias
- pontuacao acumulada

## 4.6 Tela de melhores terceiros

Objetivo:

- mostrar o ranking dos terceiros colocados
- destacar os 8 classificados

Campos:

- grupo
- time
- pontos
- vitorias
- pontuacao acumulada
- status classificado ou eliminado

## 4.7 Tela de chaveamento

Objetivo:

- exibir os confrontos do mata-mata

Fases previstas:

- 16 avos de final
- oitavas
- quartas
- semifinal
- disputa de terceiro, se a Copa oficial mantiver essa fase
- final

Observacao:

- o sistema deve seguir a estrutura oficial da Copa 2026; a disputa de terceiro lugar sera habilitada apenas se estiver prevista no chaveamento oficial usado

## 4.8 Tela publica

Objetivo:

- disponibilizar consulta simples e bonita para os participantes

Secoes:

- hero com status da competicao
- jogos da rodada atual
- grupos e tabela
- classificados
- chaveamento

## 5. Entidades do Sistema

## 5.1 AdminUser

- id
- username
- passwordHash
- createdAt
- updatedAt

## 5.2 Tournament

- id
- name
- season
- status
- currentPhase
- currentRound
- createdAt
- updatedAt

## 5.3 Group

- id
- code
- name
- displayOrder
- tournamentId

Exemplo:

- grupo A
- grupo B
- ate grupo L

## 5.4 Team

- id
- cartoleiroName
- cartolaTeamName
- countryName
- fifaGroupCode
- fifaGroupPosition
- isActive
- tournamentId
- createdAt
- updatedAt

## 5.5 Match

- id
- tournamentId
- phase
- roundNumber
- groupId nullable
- bracketSlot nullable
- homeTeamId
- awayTeamId
- homeScore
- awayScore
- scoreDifference
- resultType
- winnerTeamId nullable
- isTieWithinThreshold
- status
- scheduledOrder
- createdAt
- updatedAt

## 5.6 TeamStats

- id
- tournamentId
- teamId
- groupId
- played
- wins
- draws
- losses
- points
- victoryBalance
- cumulativeScore
- updatedAt

## 5.7 ThirdPlaceRanking

- id
- tournamentId
- teamId
- groupId
- rankingPoints
- rankingWins
- rankingCumulativeScore
- qualified
- rankingOrder

## 5.8 ManualDecision

- id
- tournamentId
- decisionType
- referenceId
- reason
- decidedBy
- decidedAt

Usos:

- desempate de grupo
- desempate de terceiro colocado
- ajuste excepcional de chaveamento

## 5.9 ImportJob

- id
- fileName
- totalRows
- importedRows
- failedRows
- status
- createdAt

## 6. Regras de Negocio

## 6.1 Importacao de participantes

O sistema deve importar um CSV com as colunas:

- `cartoleiro_name`
- `country_name`
- `cartola_team_name`

Durante a importacao o sistema deve:

- identificar automaticamente o grupo da selecao
- identificar a posicao da selecao na tabela oficial do grupo
- validar se ha exatamente 48 selecoes unicas
- impedir duplicidade de selecao
- impedir duplicidade de time do Cartola, se voce quiser essa validacao ativa

## 6.2 Geracao da fase de grupos

A partir da tabela oficial da Copa, o sistema gera os confrontos da fase de grupos.

Exemplo conceitual:

- rodada 1 do grupo X: posicao 1 x posicao 2, posicao 3 x posicao 4
- rodada 2: conforme tabela oficial
- rodada 3: conforme tabela oficial

Importante:

- a logica deve usar a tabela real da Copa 2026 e nao um padrao generico inventado
- a selecao de cada cartoleiro define em qual vaga oficial ela esta dentro do grupo

## 6.3 Calculo do resultado do jogo

Formula:

- `diferenca = abs(homeScore - awayScore)`
- se `diferenca <= 5.00`, empate
- se `diferenca > 5.00`, vence o maior score

Saidas calculadas:

- vencedor
- resultado
- pontos ganhos
- atualizacao da estatistica dos dois times

## 6.4 Atualizacao da classificacao de grupo

Sempre que uma partida for salva ou alterada, o sistema deve:

- recalcular todas as estatisticas do grupo
- ordenar pela regra oficial definida neste projeto
- atualizar posicoes do grupo

## 6.5 Classificacao dos melhores terceiros

Ao encerrar a fase de grupos, o sistema deve:

- localizar o terceiro colocado de cada grupo
- gerar ranking geral dos 12 terceiros
- ordenar pelos criterios definidos
- classificar os 8 melhores

## 6.6 Geracao do mata-mata

Ao fim da fase de grupos, o sistema deve:

- identificar os 12 primeiros colocados
- identificar os 12 segundos colocados
- identificar os 8 melhores terceiros
- montar os 16 confrontos do mata-mata inicial com base na regra oficial da Copa 2026

Importante:

- como o chaveamento da Copa para terceiros classificados depende das combinacoes dos grupos classificados, a aplicacao precisa ter uma tabela de mapeamento oficial dessas combinacoes
- essa tabela deve ser salva no sistema como configuracao fixa
- a implementacao agora usa uma matriz fechada com as 495 combinacoes oficiais de terceiros classificados
- essa matriz foi extraida da tabela publicada no ecossistema de referencia da competicao e salva em arquivo versionado do projeto

## 6.7 Mata-mata

No mata-mata a regra de tolerancia de `5.00 pontos` nao se aplica.

O sistema deve calcular assim:

- classifica quem fizer a maior pontuacao na rodada
- se houver empate exato de pontuacao, classifica quem tiver a melhor campanha por pontos na competicao

Observacao:

- `melhor campanha por pontos` sera interpretada como maior total de pontos conquistados na competicao ate aquele momento
- se ainda houver empate absoluto, o sistema deve sinalizar decisao manual do administrador

## 6.8 Controle de rodada atual

O admin deve conseguir definir:

- fase atual
- rodada atual
- se a rodada esta aberta para lancamento
- se a rodada foi homologada

## 7. Modelo de Navegacao

## 7.1 Administrativo

- `/admin/login`
- `/admin`
- `/admin/times`
- `/admin/jogos`
- `/admin/grupos`
- `/admin/terceiros`
- `/admin/chaveamento`
- `/admin/configuracoes`

## 7.2 Publico

- `/`
- `/grupos`
- `/jogos`
- `/classificacao`
- `/mata-mata`

## 8. Stack Recomendada

Objetivo: manter a stack simples, bonita e facil de hospedar.

### 8.1 Frontend

- React
- Vite
- React Router
- Tailwind CSS

### 8.2 Backend

- Node.js
- Express

### 8.3 Banco

- SQLite com Prisma ORM

### 8.4 Autenticacao

- login simples com usuario unico
- senha criptografada com bcrypt
- sessao via cookie seguro

### 8.5 Deploy

Para simplicidade de teste inicial:

- frontend publico e admin no mesmo projeto
- backend integrado servindo API e build do frontend

Isso reduz complexidade de deploy.

## 9. Estrutura Tecnica Sugerida

```text
/
  docs/
    arquitetura-sistema-cartola-copa.md
  data/
    fifa-2026-groups.json
    fifa-2026-group-matches.json
    fifa-2026-knockout-map.json
  prisma/
    schema.prisma
    seed.ts
  src/
    server/
      app.ts
      routes/
      services/
      repositories/
      auth/
      utils/
    web/
      main.tsx
      app/
      pages/
      components/
      features/
      styles/
  uploads/
    imports/
```

## 10. APIs Previstas

## 10.1 Auth

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

## 10.2 Times

- `GET /api/teams`
- `POST /api/teams`
- `PUT /api/teams/:id`
- `DELETE /api/teams/:id`
- `POST /api/teams/import`

## 10.3 Jogos

- `GET /api/matches`
- `GET /api/matches/current-round`
- `POST /api/matches/:id/score`
- `POST /api/matches/recalculate`

## 10.4 Classificacao

- `GET /api/groups`
- `GET /api/groups/standings`
- `GET /api/third-places`
- `GET /api/bracket`

## 10.5 Configuracoes

- `GET /api/tournament`
- `PUT /api/tournament/current-round`
- `POST /api/tournament/generate-group-stage`
- `POST /api/tournament/generate-knockout`

## 11. Visual e Experiencia

Direcao visual recomendada:

- visual editorial esportivo
- fundo com gradientes quentes e frios inspirados em transmissao esportiva
- cards com vidro fosco leve
- tipografia forte para placares e rodadas
- tabelas sofisticadas com bom contraste
- layout responsivo para celular, porque muita gente vai abrir pelo WhatsApp

## 12. Hospedagem Gratuita para Testes

Melhor opcao recomendada para deixar funcionando sem custo por mais tempo:

- `Vercel + Neon`

Motivos:

- a `Vercel` mantem plano `Hobby` gratuito e e excelente para publicar frontend e API do projeto
- o `Neon` mantem plano `Free` sem limite de tempo e com Postgres serverless
- essa combinacao evita depender de disco local, o que e importante para nao perder dados
- fica melhor para um ambiente "quase definitivo" de testes do que usar SQLite em hospedagem gratuita

Alternativas:

- `Render`: bom para app full-stack simples, mas o Postgres gratuito oficial aparece com `30-day limit` e discos persistentes sao cobrados a parte
- `Cloudflare Pages/Workers`: muito bom em performance, mas aumenta a complexidade da aplicacao
- `Railway`: boa experiencia, mas o plano gratuito atual nao e o mais previsivel para manter o sistema rodando continuamente sem custo

Observacao importante sobre banco:

- para desenvolvimento local, `SQLite` continua sendo a opcao mais simples
- para o ambiente publicado de teste, a recomendacao passa a ser `Postgres no Neon`
- por isso, a implementacao deve usar `Prisma`, permitindo desenvolver localmente com SQLite e migrar para Postgres no deploy

## 13. Fases de Entrega

### Fase 1

- iniciar projeto full-stack
- configurar frontend, backend e banco
- criar schema Prisma
- criar autenticacao admin

### Fase 2

- criar importacao CSV
- cadastrar participantes
- armazenar tabela oficial da Copa
- gerar fase de grupos automaticamente

### Fase 3

- registrar pontuacoes dos jogos
- calcular grupos
- montar dashboard admin
- criar area publica

### Fase 4

- classificar melhores terceiros
- gerar mata-mata oficial
- criar tela de chaveamento
- tratar desempates manuais

## 14. Pendencias Antes da Implementacao

Pendencias funcionais criticas:

- nenhuma regra principal pendente neste momento

Pendencias tecnicas que serao resolvidas na implementacao:

- definir adaptador de banco para desenvolvimento local e deploy
- montar arquivo CSV inicial a partir da imagem enviada
- registrar localmente a tabela oficial da Copa 2026 em arquivos de configuracao

## 15. Proximo Passo

Depois da sua confirmacao sobre a regra do mata-mata, a implementacao pode comecar nesta ordem:

1. estrutura base do projeto
2. banco e entidades
3. importacao CSV criado a partir da sua imagem
4. geracao automatica dos grupos
5. dashboard e telas administrativas
6. area publica
