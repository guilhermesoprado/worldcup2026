# Interacao Champs 2026

Sistema web para administrar o campeonato do grupo de WhatsApp no formato da Copa do Mundo.

## O que ja esta pronto

- area publica com grupos, classificacao, melhores terceiros e jogos da rodada atual
- login administrativo
- dashboard admin para lancar pontuacoes da rodada
- tela de cadastro, edicao, exclusao e importacao de times por CSV
- calculo automatico de empate na fase de grupos com tolerancia de 5 pontos
- calculo automatico do mata-mata preparado para desempate por melhor campanha em pontos
- matriz oficial completa das 495 combinacoes dos melhores terceiros para o mata-mata
- base inicial carregada com os 48 participantes da imagem

## Stack

- React + Vite no frontend
- Express no backend
- persistencia local em `data/database.json`

## Observacao importante sobre persistencia

Durante a implementacao, o Prisma apresentou erro de engine neste caminho do Windows. Para nao travar o projeto, a persistencia ativa ficou em arquivo JSON, com estrutura pensada para depois trocar por banco gerenciado no deploy final.

Resultado pratico:

- localmente voce ja consegue testar o sistema completo
- em servidor Node tambem funciona
- para publicacao definitiva com persistencia robusta sem depender de disco local, o proximo passo recomendado e plugar `Neon Postgres`

## Como rodar localmente

1. Instale as dependencias:

```bash
npm install
```

2. Inicie o ambiente de desenvolvimento:

```bash
npm run dev
```

3. Acesse:

- publico: `http://localhost:5173`
- api/backend: `http://localhost:3001`

## Login padrao

- usuario: `admin`
- senha: `admin123`

## Build de producao

```bash
npm run build
npm start
```

Depois disso, a aplicacao servira o frontend compilado e a API no mesmo servidor.

## CSV inicial

O CSV com os 48 participantes esta em [data/initial-teams.csv](/d:/Pessoal/Estudo%20Programação/IA/Projetos/Cartola%20Copa%20do%20mundo/data/initial-teams.csv).

Ele pode ser reutilizado na tela de importacao.

## Estrutura principal

- [docs/arquitetura-sistema-cartola-copa.md](/d:/Pessoal/Estudo%20Programação/IA/Projetos/Cartola%20Copa%20do%20mundo/docs/arquitetura-sistema-cartola-copa.md)
- [src/web](/d:/Pessoal/Estudo%20Programação/IA/Projetos/Cartola%20Copa%20do%20mundo/src/web)
- [src/server](/d:/Pessoal/Estudo%20Programação/IA/Projetos/Cartola%20Copa%20do%20mundo/src/server)

## Proximos passos recomendados

- implementar o chaveamento visual completo do mata-mata
- trocar o adaptador de persistencia local por Postgres no Neon para o deploy definitivo
