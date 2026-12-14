# DOCUMENTAÇÃO TÉCNICA DO PROJETO: CRYPTOTRACK / TERMINAL FINANCEIRO

> **Versão:** 1.3.0  
> **Status:** Produção / Base Estável  
> **Público:** Nova Equipe de Engenharia de Software e Design de Interface  
> **Data:** Outubro de 2026  

---

## 1. VISÃO GERAL DO PRODUTO

O **CryptoTrack** é um terminal web de gestão financeira e controle de operações para o mercado de criptoativos. O sistema foi concebido para atender tanto traders ativos quanto investidores de longo prazo (holders), fornecendo ferramentas de alta precisão para:

1. **Trade Desk (Mesa de Operações):** Gestão de posições alavancadas e táticas (LONG e SHORT), rastreamento visual de preços em tempo real em relação a alvos e stop loss, cálculo de risco/retorno (1R a 6R), saídas parciais e totais, além de diário comportamental/psicológico de cada trade.
2. **Hold Desk (Portfólio Spot):** Monitoramento de aportes de acumulação (DCA), cálculo automático de preço médio ponderado, alvos de realização de lucros e acompanhamento de retorno patrimonial consolidado por ativo.
3. **Motor de Alertas e Execução em Tempo Real:** Monitoramento contínuo de cotações de mercado para identificar quando ordens atingiram Stop Loss ou Alvos, com disparo de alertas sonoros sintetizados e execução de fechamentos em lote com registro automático de PnL.
4. **Gerenciador de Instituições & Central de Sincronização:** Controle de credenciais de APIs (CEX, DEX, Wallets), suporte a subcontas (Spot, Futuros USDT-M/Coin-M, Bots/Grid, Funding, Earn) e importação/sincronização de dados.
5. **Dashboard Consolidado:** Métricas patrimoniais agregadas, gráficos de distribuição e alocação de risco, além de histórico de desempenho.

---

## 2. STACK TECNOLÓGICA & FERRAMENTAL

| Camada | Tecnologia | Versão | Justificativa / Uso |
|---|---|---|---|
| **Linguagem** | TypeScript | ~5.8.2 | Tipagem estrita de contratos financeiros, cotações e modelos de dados. |
| **Framework UI** | React | 19.0.1 | Renderização orientada a componentes funcionais e hooks. |
| **Bundler / Dev Server** | Vite | 6.2.3 | Transpilação instantânea em porta 3000 e compilação otimizada. |
| **Estilização** | Tailwind CSS v4 | 4.1.14 | Utility-first via `@import "tailwindcss";` e variáveis de design tokens CSS. |
| **Animações** | Motion (`motion/react`) | 12.23.24 | Transições sutis de modais e alertas sem overhead. |
| **Gráficos** | Recharts | 3.8.1 | Gráficos de alocação de patrimônio e curvas de PnL. |
| **Ícones** | Lucide React | 0.546.0 | Biblioteca de ícones vetoriais padronizada e leve. |
| **Persistência Atual** | LocalStorage | N/A | Operação client-side instantânea e desacoplada, pronta para sincronia em nuvem. |
| **Backend / Supabase** | `@supabase/supabase-js` | 2.108.1 | SDK já configurado e tipado para persistência relacional futura. |

---

## 3. GUIA VISUAL & SISTEMA DE DESIGN (SWISS / TERMINAL HUD)

O projeto segue princípios de **design suíço**, **terminal financeiro industrial** e **minimalismo funcional**, eliminando ruídos visuais para maximizar o foco nos dados numéricos.

### 3.1. Tipografia e Numerais

1. **Família Primária — `Inter` (sans-serif):**
   - Carregada via Google Fonts nos pesos 300, 400, 500, 600 e 700.
   - Aplicada em textos de interface, rótulos e controles.
2. **Família Técnica & Numérica — Monospace de Sistema (`font-mono` / `tabular-nums`):**
   - Aplicada em valores monetários (`$ 64,500.00`), percentuais, preços de entrada/saída, quantidades e campos de chaves criptográficas (API Key, Secret, Hashes).
   - A classe `tabular-nums` garante que todos os dígitos numéricos tenham largura idêntica, impedindo desalinhamentos em tabelas e tickers oscilantes.
3. **Escala e Tracking (Letter-Spacing):**
   - Títulos Principais: `text-base` ou `text-lg font-semibold tracking-tight`.
   - Rótulos e Metadados: `text-[10px]` a `text-xs font-medium text-[var(--text-muted)]`.
   - Microtextos Técnicos: `text-[9px]` a `text-[11px] font-mono`.

### 3.2. Regra Fundamental de Cores (Cromaticidade Funcional)

> **REGRA DE OURO DO PROJETO:**  
> **Verde e vermelho são de uso ESTRITO para indicações de mercado financeiro:**
> - **Verde (`emerald-500` / `emerald-600`):** Exclusivo para lucros/ganhos percentuais (`+12.4%`), PnL positivo (`+$250.00`) e posições/ordens do tipo **LONG** (▲).
> - **Vermelho (`rose-500` / `rose-600`):** Exclusivo para perdas/prejuízos (`-4.2%`), PnL negativo (`-$80.00`) e posições/ordens do tipo **SHORT** (▼).

**Nenhum botão de ação genérica deve ser verde ou vermelho:**
- **Botões de Ação Primária:** Azul técnico financeiro (`#2563eb` / `bg-blue-600 hover:bg-blue-500 text-white`). Exemplos: *Registrar Trade*, *Salvar*, *Novo Aporte*, *Sincronizar API*, *Confirmar Saída*, *Executar Fechamentos*.
- **Botões de Ação Secundária:** Neutros / translúcidos com borda sutil (`btn-secondary` ou `border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]`). Exemplos: *Cancelar*, *Voltar*, *Limpar*, *Fechar*.
- **Status de Conexão e Badges Neutros:** Tons de `slate-400` ou `zinc-400` para status conectado (evitando o ponto verde que causaria confusão visual com ordens de compra).

### 3.3. Geometria e Limpeza Estrutural

- **Fim das Caixas Pesadas:** Eliminação de bordas espessas (`rounded-2xl`, sombras volumosas e padding excessivo). A interface utiliza agora `rounded-lg` e `rounded-md`, com bordas de 1px sutis (`border-[var(--border-color)]`).
- **Botões Compactos:** Botões têm alturas controladas (`h-8` a `h-9` ou `py-1.5 px-3`), evitando botões largos desnecessários que ocupavam espaço vertical de leitura.

---

## 4. ESTRUTURA DO CÓDIGO E ARQUITETURA DE ARQUIVOS

```
├── index.html                   # Entry point com carregamento de fontes (Inter) e meta tags
├── package.json                 # Dependências e scripts de execução/build
├── vite.config.ts               # Configuração do Vite com Tailwind v4 e React plugins
├── tsconfig.json                # Configurações do compilador TypeScript
├── src/
│   ├── main.tsx                 # Montagem do React na DOM
│   ├── App.tsx                  # Componente raiz: navegação de abas, ticker de cotações, gerenciamento de estado global e modais
│   ├── index.css                # Variáveis de tema (dark/light), design tokens e classes utilitárias (.btn-primary, .btn-secondary, etc.)
│   ├── types.ts                 # Contratos de tipos (Trade, Hold, Instituicao, CoinPrice, etc.)
│   ├── components/
│   │   ├── DashboardView.tsx           # Visão consolidada de patrimônio e gráficos
│   │   ├── TradeDeskView.tsx           # Mesa de operações de trade ativo e histórico
│   │   ├── HoldDeskView.tsx            # Carteira spot (DCA, aportes, preço médio)
│   │   ├── NewTradeForm.tsx            # Formulário e calculadora de dimensionamento de trades
│   │   ├── NewHoldForm.tsx             # Formulário simplificado de aportes spot
│   │   ├── InstitutionsManager.tsx     # Cadastro de corretoras, chaves de API e conexões
│   │   ├── ExchangeSyncModal.tsx       # Central de seleção de subcontas e sincronização
│   │   ├── PriceAlertsBanner.tsx       # Motor de alertas e fechamento automático de gatilhos
│   │   ├── MarketSimulator.tsx         # Simulador de oscilação de preços de teste
│   │   ├── CSVImporter.tsx             # Importador genérico de planilhas CSV
│   │   ├── DBBlueprint.tsx             # Diagrama conceitual da arquitetura de dados relacional
│   │   └── BrokerConnectionsView.tsx   # Painel estendido de contas de corretora
│   └── lib/
│       ├── exchangeApi.ts       # Simulação e integração de endpoints REST de exchanges
│       ├── brokerApi.ts         # Adaptadores para consulta de saldos e posições
│       └── supabase.ts          # Cliente configurado do Supabase para futura sincronização remota
```

---

## 5. DETALHAMENTO DOS MÓDULOS E REGRAS DE NEGÓCIO

### 5.1. TradeDeskView (`src/components/TradeDeskView.tsx`)
- **Gestão de Posições:**
  - Status possíveis: `'Aberto'`, `'Fechado_Gain'`, `'Fechado_Loss'`.
  - Posições em aberto calculam PnL não realizado dinamicamente em função da cotação corrente do ativo (`current_price`).
  - Posições finalizadas registram `pnl_realizado` fixado no encerramento.
- **Barra de Track Visual:**
  - Calcula a proporção matemática entre o Preço de Compra/Entrada, o Stop Loss e os Alvos de 1 a 6.
  - Exibe marcador triangular: Verde (▲) para posições LONG no lucro, Vermelho (▼) para SHORT ou posições contra a tendência.
- **Encerramento Parcial ou Total:**
  - Modal dedicado que permite fechar 100% da posição ou liquidar frações parciais (ex.: 50% no Alvo 1), liberando caixa e recalculando a quantidade restante (`quantidade_restante`).
- **Diário Comportamental:**
  - Campo JSON embutido na coluna de notas para registrar disciplina operacional (`SEGUIU_PLANO`, `HESITOU`, `IGNOROU`), estado emocional do operador e aprendizados do trade.

### 5.2. HoldDeskView (`src/components/HoldDeskView.tsx`)
- **Cálculo de Preço Médio Ponderado:**
  $$\text{Preço Médio} = \frac{\sum (\text{Preço de Compra}_i \times \text{Quantidade}_i)}{\sum \text{Quantidade}_i}$$
- **Separação por Corretora e Consolidação:** Permite visualizar tanto transações brutas de aporte quanto a posição consolidada líquida por ativo.
- **Importação/Exportação CSV:** Template padronizado com campos `data_hora,exchange,moeda,tipo,preco_compra,quantidade,valor_investido,alvo_1,alvo_2,alvo_3,notas`.

### 5.3. NewTradeForm & Dimensionamento de Risco (`src/components/NewTradeForm.tsx`)
- **3-Way Binding Automático:** Alterar o Preço de Entrada ou a Quantidade atualiza automaticamente o Valor Total da Posição e vice-versa.
- **Calculadora de Lote (Position Sizing):**
  - Permite ao operador definir o Risco Financeiro Máximo (ex.: `$50.00`).
  - O sistema calcula automaticamente o tamanho exato do lote em função da distância percentual até o Stop Loss:
    $$\text{Quantidade Sugerida} = \frac{\text{Risco Máximo (\$)}}{|\text{Preço Entrada} - \text{Stop Loss}|}$$
  - Mostra os stops de referência parciais: S1 (30%), S2 (70%) e S3 (Stop total).

### 5.4. Motor de Validação & Alertas (`src/components/PriceAlertsBanner.tsx`)
- **Identificação de Gatilhos:** Compara a cada atualização de cotação se:
  - Para LONG: $\text{Preço Atual} \le \text{Stop Loss}$ (Stop acionado) OU $\text{Preço Atual} \ge \text{Alvo}_n$ (Alvo atingido).
  - Para SHORT: $\text{Preço Atual} \ge \text{Stop Loss}$ (Stop acionado) OU $\text{Preço Atual} \le \text{Alvo}_n$ (Alvo atingido).
- **Alerta Sonoro:** Utiliza a Web Audio API nativa (`AudioContext`) para gerar bipes senoidais discretos de confirmação, dispensando arquivos de áudio externos.
- **Execução em Lote:** O botão *Executar Fechamentos* encerra automaticamente as ordens disparadas e computa o PnL correspondente na banca.

### 5.5. Central de Contas & Sincronização (`InstitutionsManager.tsx` e `ExchangeSyncModal.tsx`)
- Suporte a credenciais de API: `api_key`, `api_secret` e `passphrase` (essencial para corretoras como OKX, KuCoin e Bitget).
- Separação clara entre tipos de contas: **Spot**, **Futuros USDT-M/Coin-M**, **Bots/Grid**, **Funding** e **Earn**.
- Modo de teste de conexão com medição de latência de resposta em milissegundos.

---

## 6. MODELO DE DADOS & PERSISTÊNCIA

O sistema utiliza chaves de armazenamento local com prefixo `@kryp-terminal:`:

| Chave LocalStorage | Tipo de Dado | Descrição |
|---|---|---|
| `@kryp-terminal:trades` | `Trade[]` | Lista de todas as operações ativas e encerradas da Trade Desk |
| `@kryp-terminal:holds` | `Hold[]` | Registro histórico de compras e vendas spot |
| `@kryp-terminal:instituicoes` | `Instituicao[]` | Corretoras cadastradas e respectivas chaves de API |
| `@kryp-terminal:saldo-banca` | `number` | Saldo líquido de capital livre da banca |
| `@kryp-terminal:theme` | `'dark' \| 'light'` | Preferência de tema do operador (padrão: dark) |

### 6.1. Contrato de Tipos Principal (`src/types.ts`)
Consulte o arquivo `src/types.ts` para verificar os campos completos de `Trade`, `Hold`, `Instituicao`, `CoinPrice` e `BrokerAccount`.

---

## 7. MANUAL DE DESENVOLVIMENTO PARA A NOVA EQUIPE

### 7.1. Execução do Projeto
```bash
# 1. Instalar dependências
npm install

# 2. Executar servidor de desenvolvimento (Porta 3000)
npm run dev

# 3. Validar tipagem e linting
npm run lint

# 4. Gerar build de produção
npm run build
```

### 7.2. Check-list de Qualidade ao Criar Novas Telas
1. **Verificar Cores dos Botões:** Nunca utilize `bg-emerald-*` ou `bg-rose-*` em botões de ação ou submissão. Utilize a classe utilitária `.btn-primary` (azul técnico) ou `.btn-secondary` (neutro com borda).
2. **Textos Curtos e Objetivos:** Evite títulos longos, subtítulos descritivos redundantes e banners de ajuda óbvios. Mantenha os rótulos concisos (ex.: *Geral*, *Notas*, *Operações*).
3. **Números Monospaçados:** Sempre que exibir preços, saldos ou quantidades, utilize `font-mono` e `tabular-nums` para preservar o alinhamento das colunas.
4. **Reserva de Cores:** Verde e vermelho devem indicar apenas **ganho/perda** e **long/short**. Badges de ativos (BTC, ETH, etc.) e ícones neutros devem usar escala de cinza/slate.

---

## 8. ROTEIRO SUGERIDO PARA PRÓXIMAS VERSÕES (ROADMAP)

1. **WebSockets Nativos de Cotações:** Conectar os feeds de preços diretamente às streams públicas de Binance/Bybit WebSocket (`wss://stream.binance.com:9443/ws/!miniTicker@arr`).
2. **Autenticação Multi-inquilino (Auth & Supabase):** Ativar a sincronização em nuvem das tabelas de `trades`, `holds` e `institutions` utilizando as credenciais já integradas em `src/lib/supabase.ts`.
3. **Cálculo Automatizado de IR e Relatórios:** Módulo para cálculo de impostos de ganho de capital em operações de swing e day trade conforme regras da Receita Federal.
4. **Webhooks de Notificação:** Envio de alertas de Stop Loss e Alvos para Telegram ou Discord.

---
*Documentação consolidada para transição técnica de equipe.*
