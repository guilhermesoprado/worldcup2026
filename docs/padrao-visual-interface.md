# Padrão Visual da Interface

## Objetivo

Este documento define a linguagem visual oficial do projeto `Copa do Mundo 2026`.
Ele deve orientar todas as páginas públicas e administrativas para que a aplicação
mantenha uma identidade única, profissional, editorial e esportiva.

## Direção de marca

- Tom visual: editorial esportivo, institucional, limpo e sofisticado
- Sensação: organização, credibilidade, ritmo de competição e clareza operacional
- Prioridade: mobile-first, leitura rápida e blocos com hierarquia nítida
- Evitar: aparência de dashboard genérico, excesso de cores, excesso de sombra e blocos pesados

## Tipografia

### Fonte principal

- `Hanken Grotesk`
- Uso:
  - títulos de página
  - títulos de cards
  - botões
  - tabelas
  - formulários
  - navegação

### Fonte auxiliar

- `JetBrains Mono`
- Uso:
  - labels auxiliares
  - status
  - overlines
  - métricas técnicas
  - rodadas, fases e identificadores

### Hierarquia

- Título principal: peso `800`, tracking levemente negativo
- Título de seção: peso `700`
- Texto de apoio: peso `400/500`, contraste médio
- Meta e legenda: `JetBrains Mono`, caixa alta, tracking expandido

## Paleta oficial

### Base

- `--bg-page`: `#eef2f6`
- `--bg-page-top`: `#f7f9fb`
- `--surface-primary`: `rgba(255, 255, 255, 0.96)`
- `--surface-secondary`: `#f4f7fb`
- `--surface-muted`: `#eef3f8`

### Texto

- `--text-primary`: `#102235`
- `--text-strong`: `#052e21`
- `--text-muted`: `#6f7d8d`
- `--text-soft`: `#8a96a5`

### Verde institucional

- `--brand-700`: `#003527`
- `--brand-600`: `#0a6f49`
- `--brand-500`: `#0e7f3f`
- `--brand-300`: `#6cf8bb`

### Apoio

- `--line-soft`: `rgba(11, 20, 36, 0.08)`
- `--line-subtle`: `rgba(11, 20, 36, 0.05)`
- `--warning-soft`: `rgba(246, 159, 13, 0.16)`
- `--danger-soft`: `rgba(211, 72, 91, 0.14)`

## Superfícies

### Cards e painéis

- Fundo branco frio sem transparência agressiva
- Bordas discretas
- Cantos arredondados entre `20px` e `28px`
- Sombra suave, com profundidade baixa
- Conteúdo com respiro generoso, mas sem parecer inflado

### Hero administrativo

- Deve conversar com o hero público
- Fundo claro com nuance verde sutil
- Nunca usar gradiente chamativo demais
- Deve priorizar:
  - nome da página
  - contexto
  - 1 ou 2 indicadores principais

## Navegação

### Sidebar administrativa

- Deve ser silenciosa e estrutural
- Não usar elementos decorativos excessivos
- Itens com:
  - título forte
  - estado ativo elegante
  - fundo leve
  - espaçamento consistente

### Estado ativo

- Fundo verde profundo
- Texto branco
- Realce discreto, sem exagero de sombra

## Botões

### Primário

- Gradiente verde institucional
- Texto claro
- Peso `700`
- Uso: ações principais como salvar, gerar e entrar

### Secundário

- Fundo claro
- Borda suave
- Hover com leve elevação
- Uso: ações auxiliares e navegação funcional

### Perigo

- Mesmo padrão do secundário
- Cor de texto e hover em escala de vermelho suave

## Formulários

- Campos com fundo branco
- Borda clara
- Raio entre `14px` e `18px`
- Foco com contorno verde suave
- Labels com contraste médio
- Placeholders discretos

## Tabelas

- Cabeçalho com fundo frio
- Texto técnico em `JetBrains Mono` apenas onde fizer sentido
- Linhas com separação suave
- Estados especiais:
  - sucesso/classificado: verde translúcido
  - disputa: laranja translúcido
  - edição pendente: amarelo suave

## Layout

### Espaçamento

- Grid base:
  - `12px`
  - `16px`
  - `20px`
  - `24px`
  - `32px`
- Evitar medidas arbitrárias fora desse ritmo

### Responsividade

- Prioridade total para `320px` a `430px`
- Tabelas devem virar blocos compactos quando necessário
- Nunca exigir rolagem horizontal para leitura principal

## Aplicação por tipo de página

### Página pública

- Hero como elemento de identidade
- Cards editoriais
- Status esportivos claros
- Ênfase em classificação, resultados e progressão

### Login administrativo

- Deve parecer porta institucional do sistema
- Card central com apresentação forte e limpa

### Dashboard administrativo

- Deve usar:
  - hero administrativo
  - cards de métricas
  - blocos de ação
  - tabelas consistentes

### Jogos, participantes e mata-mata

- Devem herdar a mesma base de:
  - botões
  - campos
  - cards
  - títulos
  - tabelas

## Regra de manutenção

Toda nova página deve:

- reutilizar as cores oficiais
- respeitar a dupla tipográfica estabelecida
- usar as superfícies e bordas padrão
- seguir a mesma linguagem dos títulos e botões
- ser validada primeiro em mobile
