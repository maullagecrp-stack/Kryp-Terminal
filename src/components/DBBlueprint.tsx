import React, { useState } from 'react';
import { Database, FolderTree, Check, Copy, Info } from 'lucide-react';

export default function DBBlueprint() {
  const [copiedSql, setCopiedSql] = useState(false);

  const sqlSchema = `-- ==========================================
-- SCRIPT DE BANCO DE DADOS: SUPABASE / POSTGRESQL
-- PORTFÓLIO UNIFICADO (TRADES + SPOT), INSTITUIÇÕES E CONTAS
-- ==========================================

-- 1. Tipos ENUM
CREATE TYPE trade_status AS ENUM ('Aberto', 'Fechado_Gain', 'Fechado_Loss');
CREATE TYPE trade_direction AS ENUM ('Long', 'Short');
CREATE TYPE hold_side AS ENUM ('Compra', 'Venda');
CREATE TYPE instituicao_tipo AS ENUM ('CEX', 'DEX', 'Wallet', 'Bank');

-- 2. Tabela de Instituições (Exchanges, Carteiras e Bancos)
CREATE TABLE public.instituicoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    nome VARCHAR(100) NOT NULL,
    tipo instituicao_tipo NOT NULL,
    cor_hex VARCHAR(7) NOT NULL DEFAULT '#3b82f6',
    native_coin VARCHAR(20),
    icone VARCHAR(120),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, nome)
);

ALTER TABLE public.instituicoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários gerenciam as próprias instituições" ON public.instituicoes
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 3. Tabela de Operações / Trade Desk
CREATE TABLE public.trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    data_hora TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    exchange VARCHAR(100) NOT NULL,
    moeda VARCHAR(20) NOT NULL,
    tipo_operacao trade_direction NOT NULL DEFAULT 'Long',
    preco_compra NUMERIC(20, 8) NOT NULL,
    quantidade NUMERIC(20, 8) NOT NULL,
    quantidade_restante NUMERIC(20, 8),
    taxa_corretora_usd NUMERIC(12, 4) NOT NULL DEFAULT 0,
    moeda_taxa VARCHAR(20),
    quantidade_taxa NUMERIC(20, 8),
    stop_loss NUMERIC(20, 8),
    alvo_1 NUMERIC(20, 8),
    alvo_2 NUMERIC(20, 8),
    alvo_3 NUMERIC(20, 8),
    alvo_4 NUMERIC(20, 8),
    alvo_5 NUMERIC(20, 8),
    alvo_6 NUMERIC(20, 8),
    status trade_status NOT NULL DEFAULT 'Aberto',
    pnl_realizado NUMERIC(20, 8) NOT NULL DEFAULT 0,
    estrategia VARCHAR(120),
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 4. Tabela de Portfólio Spot (Hold Desk)
CREATE TABLE public.holds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    data_hora TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    exchange VARCHAR(100) NOT NULL,
    moeda VARCHAR(20) NOT NULL,
    tipo hold_side NOT NULL DEFAULT 'Compra',
    preco_compra NUMERIC(20, 8) NOT NULL,
    quantidade NUMERIC(20, 8) NOT NULL,
    valor_investido NUMERIC(20, 8) NOT NULL,
    alvo_1 NUMERIC(20, 8),
    alvo_2 NUMERIC(20, 8),
    alvo_3 NUMERIC(20, 8),
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 5. Tabela de Contas de Corretora (Referência sem expor segredos em claro)
CREATE TABLE public.broker_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    broker VARCHAR(60) NOT NULL,
    nome_conta VARCHAR(100) NOT NULL,
    tipo_mercado VARCHAR(20) NOT NULL DEFAULT 'Spot',
    ambiente VARCHAR(20) NOT NULL DEFAULT 'Mainnet',
    status VARCHAR(30) NOT NULL DEFAULT 'Conectado',
    ultimo_sync TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 6. Índices e Políticas RLS
CREATE INDEX idx_trades_user_moeda_status ON public.trades(user_id, moeda, status);
CREATE INDEX idx_holds_user_moeda ON public.holds(user_id, moeda);
CREATE INDEX idx_instituicoes_user_nome ON public.instituicoes(user_id, nome);

ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broker_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Traders manage own trades" ON public.trades
    FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own holds" ON public.holds
    FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own broker accounts" ON public.broker_accounts
    FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
`;

  const proposedStructure = `├── .env.example
├── .gitignore
├── README.md
├── package.json
├── tailwind.config.ts (ou next.config.ts)
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── layout.tsx          # Layout Principal com Provedores
│   │   ├── page.tsx            # Página de Dashboard (Layout de Alta Densidade)
│   │   ├── trades/             # Diário / Histórico detalhado
│   │   │   └── page.tsx
│   │   └── api/                # Endpoints auxiliares (CoinGecko Proxy)
│   │       └── prices/route.ts
│   ├── components/             # Componentes Reutilizáveis (Shadcn/ui)
│   │   ├── ui/                 # Componentes Atômicos de UI (botão, tabela, card, etc.)
│   │   │   ├── button.tsx
│   │   │   ├── table.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   └── dropdown-menu.tsx
│   │   ├── trade-journal-table.tsx  # Grid de trades detalhado
│   │   ├── metrics-highlights.tsx   # Cards de PnL / Investido
│   │   ├── allocation-chart.tsx     # Recharts Donut de Alocação
│   │   └── csv-importer.tsx         # Upload e parser de CSV
│   ├── lib/
│   │   ├── supabase.ts         # Inicialização do Cliente Supabase
│   │   ├── coingecko.ts        # Integração e Cache com a API CoinGecko
│   │   └── utils.ts            # Helpers matemáticos e classes Tailwind
│   └── types/
│       └── database.types.ts   # Tipos Autogerados pelo Supabase CLI
`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(sqlSchema);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div id="db-blueprint-container" className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 text-[var(--text-main)] font-sans">
      {/* Passo 1: Estrutura de Pastas */}
      <div id="folder-structure" className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 transition-colors">
        <div className="flex items-center gap-2 mb-2 border-b border-[var(--border-color)] pb-2">
          <FolderTree className="w-4 h-4 text-[var(--accent-warn)]" />
          <h3 className="text-xs font-semibold text-[var(--text-main)]">
            Estrutura do Projeto
          </h3>
        </div>
        <div className="bg-[var(--bg-surface-subtle)] rounded-md border border-[var(--border-color)] p-2.5 overflow-x-auto max-h-[380px] text-xs">
          <pre className="font-mono text-[var(--text-muted)] leading-relaxed whitespace-pre-wrap sm:whitespace-pre">
            {proposedStructure}
          </pre>
        </div>
      </div>

      {/* Passo 2: Schema de Banco de Dados */}
      <div id="database-schema" className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 flex flex-col justify-between transition-colors">
        <div>
          <div className="flex items-center justify-between mb-2 border-b border-[var(--border-color)] pb-2">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[var(--accent-info)]" />
              <h3 className="text-xs font-semibold text-[var(--text-main)]">
                Schema SQL (PostgreSQL)
              </h3>
            </div>
            <button
              onClick={copyToClipboard}
              className="btn-secondary text-xs"
              title="Copiar SQL"
              id="btn-copy-sql"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                  <span className="text-[var(--accent-info)]">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar SQL</span>
                </>
              )}
            </button>
          </div>
          <div className="bg-[var(--bg-surface-subtle)] rounded-md border border-[var(--border-color)] p-3 overflow-x-auto max-h-[340px] text-xs">
            <pre className="font-mono text-[var(--accent-info)] leading-relaxed">
              {sqlSchema}
            </pre>
          </div>
        </div>
        <div className="mt-2.5 flex gap-2 items-center bg-[var(--accent-info-soft)] px-2.5 py-2 rounded-md border border-[var(--accent-info)]/25 text-[11px] text-[var(--text-muted)]">
          <Info className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
          <span>Colunas <code className="text-[var(--text-main)]">alvo_1</code>–<code className="text-[var(--text-main)]">alvo_6</code> suportam saídas parciais.</span>
        </div>
      </div>
    </div>
  );
}
