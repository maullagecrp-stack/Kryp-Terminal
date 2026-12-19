import {
  AlignmentType,
  BorderStyle,
  convertInchesToTwip,
  Document,
  Footer,
  Header,
  HeadingLevel,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

// Largura útil da página: US Letter (8.5in = 12240 twips) - 2 * 0.85in = 6.8in = 9792 twips
const PAGE_WIDTH_TWIPS = 12240;
const PAGE_HEIGHT_TWIPS = 15840;
const MARGIN_TWIPS = convertInchesToTwip(0.85); // 1224 twips
const CONTENT_WIDTH_TWIPS = PAGE_WIDTH_TWIPS - MARGIN_TWIPS * 2; // 9792 twips

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const COLORS = {
  navy: '0F172A',
  blue: '2563EB',
  blueDark: '1D4ED8',
  slate: '475569',
  muted: '64748B',
  border: 'CBD5E1',
  borderLight: 'E2E8F0',
  bgLight: 'F8FAFC',
  bgHeader: '1E293B',
  bgInfo: 'EFF6FF',
  bgWarn: 'FFFBEB',
  warnBorder: 'D97706',
  white: 'FFFFFF',
};

const FONT_SANS = 'Calibri';
const FONT_MONO = 'Consolas';

function makeSpacer(after = 120): Paragraph {
  return new Paragraph({ spacing: { before: 0, after }, children: [] });
}

function h1(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    spacing: { before: 320, after: 140 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 8, color: COLORS.blue, space: 4 },
    },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 30,
        color: COLORS.navy,
        font: FONT_SANS,
      }),
    ],
  });
}

function h2(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    keepNext: true,
    spacing: { before: 240, after: 100 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 24,
        color: COLORS.blueDark,
        font: FONT_SANS,
      }),
    ],
  });
}

function p(
  text:
    | string
    | Array<{ text: string; bold?: boolean; italic?: boolean; code?: boolean; color?: string }>,
  spacingAfter = 110
): Paragraph {
  const runs =
    typeof text === 'string'
      ? [new TextRun({ text, size: 21, color: COLORS.navy, font: FONT_SANS })]
      : text.map(
          (seg) =>
            new TextRun({
              text: seg.text,
              bold: seg.bold,
              italics: seg.italic,
              font: seg.code ? FONT_MONO : FONT_SANS,
              size: seg.code ? 19 : 21,
              color: seg.color || (seg.code ? COLORS.blueDark : COLORS.navy),
            })
        );

  return new Paragraph({
    spacing: { before: 0, after: spacingAfter, line: 276 },
    children: runs,
  });
}

function bullet(
  text:
    | string
    | Array<{ text: string; bold?: boolean; italic?: boolean; code?: boolean }>,
  level = 0
): Paragraph {
  const runs =
    typeof text === 'string'
      ? [new TextRun({ text, size: 20, color: COLORS.navy, font: FONT_SANS })]
      : text.map(
          (seg) =>
            new TextRun({
              text: seg.text,
              bold: seg.bold,
              italics: seg.italic,
              font: seg.code ? FONT_MONO : FONT_SANS,
              size: seg.code ? 19 : 20,
              color: seg.code ? COLORS.blueDark : COLORS.navy,
            })
        );

  return new Paragraph({
    bullet: { level },
    spacing: { before: 20, after: 70, line: 264 },
    children: runs,
  });
}

function numbered(
  text:
    | string
    | Array<{ text: string; bold?: boolean; italic?: boolean; code?: boolean }>,
  reference: string,
  level = 0
): Paragraph {
  const runs =
    typeof text === 'string'
      ? [new TextRun({ text, size: 20, color: COLORS.navy, font: FONT_SANS })]
      : text.map(
          (seg) =>
            new TextRun({
              text: seg.text,
              bold: seg.bold,
              italics: seg.italic,
              font: seg.code ? FONT_MONO : FONT_SANS,
              size: seg.code ? 19 : 20,
              color: seg.code ? COLORS.blueDark : COLORS.navy,
            })
        );

  return new Paragraph({
    numbering: { reference, level },
    spacing: { before: 20, after: 70, line: 264 },
    children: runs,
  });
}

function callout(title: string, body: string, variant: 'info' | 'warn' = 'info'): Table {
  const isWarn = variant === 'warn';
  const fill = isWarn ? COLORS.bgWarn : COLORS.bgInfo;
  const accent = isWarn ? COLORS.warnBorder : COLORS.blue;

  return new Table({
    width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
    columnWidths: [CONTENT_WIDTH_TWIPS],
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill },
            margins: {
              top: 140,
              bottom: 140,
              left: 200,
              right: 180,
            },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
              right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
              left: { style: BorderStyle.SINGLE, size: 24, color: accent },
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 50 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    size: 20,
                    color: isWarn ? '92400E' : COLORS.blueDark,
                    font: FONT_SANS,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0, line: 252 },
                children: [
                  new TextRun({
                    text: body,
                    size: 19,
                    color: COLORS.navy,
                    font: FONT_SANS,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function codeBlock(lines: string[]): Table {
  return new Table({
    width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
    columnWidths: [CONTENT_WIDTH_TWIPS],
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: COLORS.bgLight },
            margins: {
              top: 130,
              bottom: 130,
              left: 190,
              right: 190,
            },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
              left: { style: BorderStyle.SINGLE, size: 12, color: COLORS.slate },
              right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
            },
            children: lines.map(
              (line, idx) =>
                new Paragraph({
                  spacing: { before: 0, after: idx === lines.length - 1 ? 0 : 25 },
                  children: [
                    new TextRun({
                      text: line || ' ',
                      font: FONT_MONO,
                      size: 17,
                      color: COLORS.navy,
                    }),
                  ],
                })
            ),
          }),
        ],
      }),
    ],
  });
}

function styledTable(
  headers: string[],
  rows: string[][],
  columnWidthsPct?: number[]
): Table {
  const colWidthsTwips = headers.map((_, i) => {
    const pct = columnWidthsPct?.[i] ?? 100 / headers.length;
    return Math.round((CONTENT_WIDTH_TWIPS * pct) / 100);
  });
  // Ajusta última coluna para fechar exatamente CONTENT_WIDTH_TWIPS
  const sumExceptLast = colWidthsTwips.slice(0, -1).reduce((a, b) => a + b, 0);
  colWidthsTwips[colWidthsTwips.length - 1] = CONTENT_WIDTH_TWIPS - sumExceptLast;

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map((h, i) => {
      return new TableCell({
        width: { size: colWidthsTwips[i], type: WidthType.DXA },
        shading: { type: ShadingType.CLEAR, fill: COLORS.bgHeader },
        margins: {
          top: 110,
          bottom: 110,
          left: 140,
          right: 140,
        },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.bgHeader },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: COLORS.blue },
          left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.bgHeader },
          right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.bgHeader },
        },
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: h,
                bold: true,
                size: 19,
                color: COLORS.white,
                font: FONT_SANS,
              }),
            ],
          }),
        ],
      });
    }),
  });

  const bodyRows = rows.map(
    (row, rowIdx) =>
      new TableRow({
        cantSplit: true,
        children: row.map((cell, i) => {
          const fill = rowIdx % 2 === 1 ? COLORS.bgLight : COLORS.white;
          return new TableCell({
            width: { size: colWidthsTwips[i], type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill },
            margins: {
              top: 95,
              bottom: 95,
              left: 140,
              right: 140,
            },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
              left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
              right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0, line: 240 },
                children: [
                  new TextRun({
                    text: cell,
                    size: 18,
                    color: COLORS.navy,
                    font: FONT_SANS,
                  }),
                ],
              }),
            ],
          });
        }),
      })
  );

  return new Table({
    width: { size: CONTENT_WIDTH_TWIPS, type: WidthType.DXA },
    columnWidths: colWidthsTwips,
    rows: [headerRow, ...bodyRows],
  });
}

function buildCover(
  badge: string,
  title: string,
  subtitle: string,
  metaRows: Array<[string, string]>
): Array<Paragraph | Table> {
  return [
    makeSpacer(900),
    new Paragraph({
      spacing: { before: 0, after: 140 },
      children: [
        new TextRun({
          text: badge.toUpperCase(),
          bold: true,
          size: 20,
          color: COLORS.blue,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 160 },
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 52,
          color: COLORS.navy,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 400, line: 300 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.blue, space: 12 },
      },
      children: [
        new TextRun({
          text: subtitle,
          size: 25,
          color: COLORS.slate,
          font: FONT_SANS,
        }),
      ],
    }),
    makeSpacer(300),
    styledTable(['Atributo do Documento', 'Especificação'], metaRows, [34, 66]),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

function createHeaderFooterDoc(
  headerText: string,
  footerLeft: string,
  children: Array<Paragraph | Table>
): Document {
  const numberingRefs = ['num-list-1', 'num-list-2', 'num-list-3', 'num-list-4', 'num-list-5'];

  return new Document({
    creator: 'CryptoTrack Engineering',
    title: headerText,
    numbering: {
      config: numberingRefs.map((reference) => ({
        reference,
        levels: [
          {
            level: 0,
            format: LevelFormat.DECIMAL,
            text: '%1.',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 540, hanging: 300 } } },
          },
        ],
      })),
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: PAGE_WIDTH_TWIPS,
              height: PAGE_HEIGHT_TWIPS,
            },
            margin: {
              top: MARGIN_TWIPS,
              bottom: MARGIN_TWIPS,
              left: MARGIN_TWIPS,
              right: MARGIN_TWIPS,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: {
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight, space: 4 },
                },
                children: [
                  new TextRun({
                    text: headerText,
                    size: 17,
                    color: COLORS.muted,
                    font: FONT_SANS,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight, space: 4 },
                },
                children: [
                  new TextRun({
                    text: `${footerLeft}   |   Página `,
                    size: 17,
                    color: COLORS.muted,
                    font: FONT_SANS,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 17,
                    color: COLORS.muted,
                    font: FONT_SANS,
                  }),
                  new TextRun({
                    text: ' de ',
                    size: 17,
                    color: COLORS.muted,
                    font: FONT_SANS,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 17,
                    color: COLORS.muted,
                    font: FONT_SANS,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

// ============================================================================
// 1. DOCUMENTAÇÃO TÉCNICA COMPLETA (HANDOVER DE ENGENHARIA)
// ============================================================================
export function buildTechnicalDoc(): Document {
  const children: Array<Paragraph | Table> = [
    ...buildCover(
      'Documentação Técnica & Handover de Engenharia',
      'CryptoTrack — Portfólio & Diário de Trades',
      'Especificação completa de arquitetura, stack, modelos de dados, regras de negócio, integrações de corretoras, segurança criptográfica e guia de manutenção para a nova equipe de desenvolvimento.',
      [
        ['Produto / Aplicação', 'CryptoTrack (Crypto Portfolio & Trading Journal)'],
        ['Versão de Referência', '1.3.0 (Base Estável — Vite + React 19 + TypeScript)'],
        ['Público-Alvo', 'Engenheiros Frontend/Full-Stack, Arquitetos de Software, Tech Leads e QA'],
        ['Data de Consolidação', '27/11/26'],
        ['Modelo de Execução Atual', 'SPA Client-Side (Vite / Porta 3000) com Persistência LocalStorage + Cliente Supabase pronto'],
        ['Repositório / Pacote', 'react-example (package.json v0.0.0, ESM)'],
      ]
    ),

    h1('1. Visão Geral do Sistema e Escopo Funcional'),
    p(
      'O CryptoTrack é um terminal web financeiro de alta densidade projetado para traders ativos e investidores de longo prazo (holders) no mercado de criptoativos. A aplicação centraliza em uma interface única o controle tático de operações alavancadas ou direcionais (Trade Desk), a gestão de acumulação patrimonial em carteira à vista (Hold Desk / Portfólio Spot), o monitoramento contínuo de cotações ao vivo e a integração direta com APIs REST de corretoras.'
    ),
    h2('1.1 Pilares Funcionais do Produto'),
    bullet([
      { text: 'Visão Geral (DashboardView): ', bold: true },
      { text: 'Consolidação patrimonial dinâmica (Patrimônio, Investido, Realizado, Em Aberto), métricas estatísticas reais (Win Rate, Profit Factor, Max Drawdown), curva de evolução de saldo e distribuição percentual de alocação por ativo.' },
    ]),
    bullet([
      { text: 'Mesa de Operações (TradeDeskView): ', bold: true },
      { text: 'Gestão completa de operações Long e Short com status (Aberto, Fechado_Gain, Fechado_Loss), barra visual proporcional de progresso entre Stop Loss e Alvos 1 a 6, realização parcial de lucros, curva de equity filtrável por ativo e modal Raio-X com diário comportamental.' },
    ]),
    bullet([
      { text: 'Portfólio Spot (HoldDeskView): ', bold: true },
      { text: 'Controle de aportes (Compras/Vendas) com cálculo de Preço Médio Ponderado, visão consolidada por criptoativo e detalhamento expandível por corretora, metas de saída (Alvo 1 a 3), importação/exportação CSV e atualização automática de preços a cada 15 minutos.' },
    ]),
    bullet([
      { text: 'Carrossel de Cotações ao Vivo & Motor de Alertas: ', bold: true },
      { text: 'Atualização automática a cada 45 segundos via Binance Vision API (fallback Bitget Spot e Coinbase Spot), alimentando o ticker superior do portfólio e o banner PriceAlertsBanner quando uma operação atinge Stop Loss ou qualquer Alvo cadastrado.' },
    ]),
    bullet([
      { text: 'Instituições, Sincronização de APIs & Segurança: ', bold: true },
      { text: 'Cadastro de corretoras (CEX, DEX, Wallet, Bank), assinatura HMAC-SHA256 client-side via Web Crypto API, sincronização seletiva por subconta (Spot, Futuros, Bots, Funding, Earn) e cofre opcional protegido por Senha Mestre (PBKDF2 + AES-GCM 256).' },
    ]),

    h1('2. Stack Tecnológica e Dependências'),
    p('A tabela abaixo lista todas as bibliotecas instaladas em package.json, suas versões exatas e o papel arquitetural de cada uma no projeto:'),
    makeSpacer(60),
    styledTable(
      ['Dependência', 'Versão', 'Tipo', 'Responsabilidade no Projeto'],
      [
        ['react / react-dom', '^19.0.1', 'Runtime', 'Camada de interface funcional baseada em Hooks, lazy loading e Suspense.'],
        ['typescript', '~5.8.2', 'Dev', 'Tipagem estrita via tsc --noEmit (script npm run lint).'],
        ['vite / @vitejs/plugin-react', '^6.2.3 / ^5.0.4', 'Dev/Build', 'Dev server (porta 3000), proxies CORS de corretoras e build rollup com code-splitting.'],
        ['tailwindcss / @tailwindcss/vite', '^4.1.14', 'Runtime/Build', 'Estilização utility-first v4 com @import "tailwindcss"; e variáveis CSS de tema.'],
        ['recharts', '^3.8.1', 'Runtime', 'Gráficos responsivos AreaChart com gradientes e tooltips customizados.'],
        ['lucide-react', '^0.546.0', 'Runtime', 'Conjunto padronizado de ícones vetoriais SVG.'],
        ['motion', '^12.23.24', 'Runtime', 'Animações e transições de interface (disponível no bundle para microinterações).'],
        ['@supabase/supabase-js', '^2.108.1', 'Runtime', 'Cliente PostgreSQL/Auth preparado para sincronização em nuvem (com fallback mock offline).'],
        ['@google/genai', '^2.4.0', 'Runtime', 'SDK instalado na base do ambiente; não possui chamadas ativas na interface atual.'],
        ['docx', '^9.16.1', 'Runtime/Dev', 'Gerador OOXML da documentação técnica e manual do usuário em formato Word (.docx).'],
        ['express / dotenv / tsx', '^4.21.2 / ^17.2.3 / ^4.21.0', 'Runtime/Dev', 'Suporte a execução de scripts TypeScript (tsx) e eventual camada Express futura.'],
      ],
      [25, 13, 13, 49]
    ),
    makeSpacer(120),
    callout(
      'Nota sobre Dependências de Build',
      'Não há arquivo server.ts ativo no runtime atual: a aplicação roda exclusivamente como SPA estática servida pelo Vite em desenvolvimento (porta 3000) e compilada para dist/ no build de produção.',
      'info'
    ),

    h1('3. Setup do Ambiente, Scripts e Configuração de Build'),
    h2('3.1 Pré-requisitos e Comandos Principais'),
    p('Requer Node.js 20+ (ou >=18 com suporte nativo a fetch e Web Crypto) e npm. Os scripts definidos em package.json são:'),
    makeSpacer(50),
    codeBlock([
      '# Instalar dependências',
      'npm install',
      '',
      '# Subir servidor de desenvolvimento na porta 3000 (0.0.0.0)',
      'npm run dev',
      '',
      '# Validar tipagem TypeScript sem emitir arquivos',
      'npm run lint',
      '',
      '# Gerar build otimizado de produção em dist/',
      'npm run build',
      '',
      '# Pré-visualizar build de produção localmente',
      'npm run preview',
      '',
      '# Regenerar os arquivos Word (.docx) em /docs e /public/docs',
      'npx tsx scripts/generateDocs.ts',
    ]),
    makeSpacer(100),

    h2('3.2 Variáveis de Ambiente (.env.example)'),
    p('O arquivo .env.example documenta as variáveis esperadas. Quando VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não são fornecidas (ou contêm placeholders), o módulo src/lib/supabase.ts ativa automaticamente um cliente mock seguro para evitar falhas em runtime.'),
    makeSpacer(50),
    styledTable(
      ['Variável', 'Escopo', 'Finalidade'],
      [
        ['VITE_SUPABASE_URL', 'Client (Vite)', 'URL do projeto Supabase para persistência remota das tabelas trades, holds e instituicoes.'],
        ['VITE_SUPABASE_ANON_KEY', 'Client (Vite)', 'Chave pública anônima do Supabase para autenticação e consultas protegidas por RLS.'],
        ['GEMINI_API_KEY', 'Server (opcional)', 'Variável reservada do ambiente; não exposta no frontend.'],
        ['APP_URL', 'Runtime', 'URL pública onde o aplicativo está hospedado.'],
      ],
      [28, 18, 54]
    ),
    makeSpacer(100),

    h2('3.3 Configuração do Vite (vite.config.ts) e Code-Splitting'),
    p('O arquivo vite.config.ts implementa configurações críticas que a nova equipe deve preservar:'),
    bullet([
      { text: 'Otimização de Chunks (manualChunks): ', bold: true },
      { text: 'Separa bibliotecas pesadas em chunks dedicados: vendor-react (react, react-dom, scheduler), vendor-charts (recharts, d3-*), vendor-supabase (@supabase), vendor-icons (lucide-react) e vendor-docx (docx, fflate). Importante: não criar um chunk genérico "vendor" catch-all para o restante de node_modules, pois isso gera dependência circular com vendor-react no Rollup.' },
    ]),
    bullet([
      { text: 'Controle de HMR: ', bold: true },
      { text: 'Respeita process.env.DISABLE_HMR === "true" desabilitando HMR e file watching quando executado em ambientes controlados.' },
    ]),
    bullet([
      { text: 'Proxies de Desenvolvimento (CORS Bypass): ', bold: true },
      { text: 'Chamadas do navegador com cabeçalhos de autenticação customizados (ACCESS-KEY, X-MBX-APIKEY, etc.) sofrem bloqueio de CORS no preflight OPTIONS pelas corretoras. Em desenvolvimento, o Vite redireciona rotas locais para os domínios oficiais:' },
    ]),
    makeSpacer(50),
    styledTable(
      ['Rota Local (Proxy)', 'Destino Oficial (HTTPS)', 'Uso Principal'],
      [
        ['/bitget-api', 'https://api.bitget.com', 'Endpoints Bitget v2 (public/time, spot assets, mix futures, tickers)'],
        ['/binance-api', 'https://api.binance.com', 'Binance Global Spot API (account, myTrades, ping, time)'],
        ['/binance-fapi', 'https://fapi.binance.com', 'Binance Futuros USDT-M (fapi/v1/time, fapi/v2/account)'],
        ['/binance-us-api', 'https://api.binance.us', 'Fallback para contas Binance.US'],
        ['/binance-testnet', 'https://testnet.binance.vision', 'Ambiente Testnet da Binance Spot'],
        ['/bybit-api', 'https://api.bybit.com', 'Bybit v5 API'],
        ['/okx-api', 'https://www.okx.com', 'OKX v5 API'],
        ['/mexc-api', 'https://api.mexc.com', 'MEXC Spot v3 API'],
        ['/gate-api', 'https://api.gateio.ws', 'Gate.io API v4'],
        ['/kucoin-api', 'https://api.kucoin.com', 'KuCoin API v1'],
      ],
      [24, 34, 42]
    ),
    makeSpacer(80),
    callout(
      'ATENÇÃO CRÍTICA PARA DEPLOY EM PRODUÇÃO',
      'O bloco server.proxy do vite.config.ts funciona APENAS no servidor de desenvolvimento (vite dev). Em produção estática (dist/), requisições para /binance-api ou /bitget-api retornarão 404 caso não haja um proxy reverso (Nginx, Cloudflare Worker ou backend Express /api/*). Consulte a Seção 9 antes de publicar fora do ambiente de desenvolvimento.',
      'warn'
    ),

    h1('4. Arquitetura do Código e Mapa de Arquivos'),
    p('A aplicação segue arquitetura modular em React com estado principal centralizado em src/App.tsx e carregamento sob demanda (React.lazy + Suspense) para as abas secundárias, mantendo o bundle inicial compacto (~166 kB no entrypoint).'),
    makeSpacer(50),
    styledTable(
      ['Arquivo / Caminho', 'Responsabilidade Principal'],
      [
        ['index.html', 'HTML raiz (lang="pt-BR"), fontes Inter e JetBrains Mono via Google Fonts, meta tags OG.'],
        ['src/main.tsx', 'Bootstrap do ReactDOM.createRoot montando <App />.'],
        ['src/index.css', 'Tailwind v4, tokens CSS (:root e .dark), classes .input-padrao, .select-padrao, .btn-primary, .btn-secondary e estilização dark para <select>/<option>.'],
        ['src/types.ts', 'Interfaces TypeScript centrais: Trade, Hold, Instituicao, CoinPrice, BrokerAccount, FetchedExchangeTrade, FetchedExchangeBalance.'],
        ['src/App.tsx', 'Orquestração global: tema, estado persistido (trades, holds, institutions, saldoBanca), carrossel de cotações, motor de validação, lazy-loading de views e modais globais.'],
        ['src/components/DashboardView.tsx', 'Painel consolidado de patrimônio, Win Rate, Profit Factor, Drawdown, AreaChart e alocação por ativo.'],
        ['src/components/TradeDeskView.tsx', 'Mesa de Operações: tabela de trades, Track Bar (S1..S3 / A1..A6), filtros, gráfico de equity, encerramento parcial/total e modal Raio-X (diário e evolução).'],
        ['src/components/NewTradeForm.tsx', 'Formulário completo de criação/edição de trades com 3-way binding, calculadora de risco/lote, 6 alvos, consulta de cotações e diário comportamental JSON.'],
        ['src/components/HoldDeskView.tsx', 'Portfólio Spot: consolidação por moeda, cálculo de preço médio ponderado, detalhamento expansível por corretora, import/export CSV e refresh a cada 15 min.'],
        ['src/components/NewHoldForm.tsx', 'Formulário de lançamento Spot (Compra/Venda) com 3-way binding e 3 alvos de realização.'],
        ['src/components/PortfolioTickerCarousel.tsx', 'Carrossel horizontal de cotações priorizando tokens presentes no portfólio do usuário com botão de atualização manual.'],
        ['src/components/PriceAlertsBanner.tsx', 'Banner fixo no topo da área de conteúdo exibindo gatilhos ativos de Stop Loss ou Alvo (1–6) com ações de encerramento imediato ou em lote.'],
        ['src/components/InstitutionsManager.tsx', 'CRUD de corretoras/carteiras com seleção de ícone, campos de API Key/Secret/Passphrase, teste de latência e abertura do modal de sincronização.'],
        ['src/components/ExchangeSyncModal.tsx', 'Assistente de sincronização REST para buscar saldos/trades por categoria de conta (Spot, Futuros, Bots, Funding, Earn) e importar para Trade/Hold Desk.'],
        ['src/components/BrokerConnectionsView.tsx', 'Painel estendido de múltiplas contas de corretora (BrokerAccount), preparado para gestão granular por conta.'],
        ['src/components/BinanceDataSelectorModal.tsx', 'Modal especializado para sincronização Binance (saldos API, ajuste manual, trades API e importação CSV Binance).'],
        ['src/components/CSVImporter.tsx', 'Importador drag-and-drop de planilhas CSV (formato padrão Kryp e layout exportado da Binance) com preview em tabela.'],
        ['src/components/MarketSimulator.tsx', 'Simulador interativo por ativo com sliders de variação percentual e cálculo automático de Trailing Stop / Auto-Breakeven.'],
        ['src/components/MasterPasswordModal.tsx', 'Modal para definir ou desbloquear a Senha Mestre que criptografa credenciais de API no localStorage.'],
        ['src/components/CryptoTokenIcon.tsx', 'Renderizador de ícone circular de token com extração de símbolo base (extractCleanSymbol), cascata Coincap/jsDelivr e fallback colorido determinístico.'],
        ['src/components/InstitutionIcon.tsx', 'Biblioteca de ícones pré-definidos de corretoras/wallets e detecção automática pelo nome (detectIconFromName).'],
        ['src/components/DBBlueprint.tsx', 'Visualizador do Schema SQL PostgreSQL/Supabase com botão de cópia e árvore sugerida para exportação Next.js.'],
        ['src/lib/priceUpdater.ts', 'Serviço de busca de cotações 24h em tempo real (Binance Vision -> Bitget Spot -> Coinbase Spot).'],
        ['src/lib/dateFormat.ts', 'Formatadores e parsers universais padronizados em 24h: formatDateTimeDDMMAAHHMM (dd/mm/aa hh:mm), parseDateTimeDDMMAAHHMM, formatDateTimeInputMask e getLocalDateTimeInputValue.'],
        ['src/lib/cryptoStorage.ts', 'Módulo Web Crypto API: PBKDF2 (SHA-256, 310.000 iterações) + AES-GCM 256 bits para criptografar api_key, api_secret e passphrase.'],
        ['src/lib/exchangeApi.ts', 'Assinaturas HMAC-SHA256, sincronismo de timestamp Bitget (getBitgetServerTimestamp), tradutor de erros Bitget e busca de saldos/trades.'],
        ['src/lib/brokerApi.ts', 'Metadados de 9 corretoras suportadas (SUPPORTED_BROKERS), endpoints Binance Spot/Futuros/Testnet e adaptadores de sincronização.'],
        ['src/lib/docGenerator.ts', 'Gerador compartilhado (Browser + Node) da Documentação Técnica e Manual do Usuário em formato Word (.docx).'],
        ['src/lib/supabase.ts', 'Inicialização segura do cliente Supabase com mock automático caso credenciais não estejam configuradas.'],
        ['src/actions/*.ts', 'Camada de ações assíncronas para Supabase e fallback localStorage (trades.ts, holds.ts, institutions.ts, brokerAccounts.ts).'],
        ['src/data/*.ts', 'Conjunto inicial limpo (mockData.ts) e registros históricos reais importados (quantfuryData.ts, binancePositions.ts, bitgetPositions.ts).'],
      ],
      [33, 67]
    ),

    h1('5. Sistema de Design, Padrões Visuais e Regras de UI/UX'),
    p('A interface segue estética de terminal financeiro industrial (inspiração suíça e CryptoControl Pro), com suporte completo a Modo Escuro (padrão) e Modo Claro alternado pelo botão no topo da barra lateral e persistido em @kryp:theme.'),
    h2('5.1 Regra de Ouro de Cores e Tipografia'),
    bullet([
      { text: 'Verde (emerald-500) e Vermelho (rose-500): ', bold: true },
      { text: 'Uso estritamente reservado a variações financeiras (lucro/prejuízo, +%/–%) e direção da operação (LONG ▲ / SHORT ▼). Nunca usar verde ou vermelho em botões de ação genéricos.' },
    ]),
    bullet([
      { text: 'Botões Primários (.btn-primary): ', bold: true },
      { text: 'Azul técnico financeiro (#2563eb / hover #1d4ed8). Botões secundários (.btn-secondary) usam superfície neutra com borda sutil.' },
    ]),
    bullet([
      { text: 'Tipografia Numérica: ', bold: true },
      { text: 'Fonte Inter (cv05, tnum) combinada com JetBrains Mono (font-mono) e tabular-nums em preços, quantidades e PnL para evitar trepidação horizontal em listas e tickers. A função formatSmart() adapta dinamicamente de 0 a 9 casas decimais conforme a magnitude do ativo.' },
    ]),
    h2('5.2 Convenções Obrigatórias de UX e Armadilhas Resolvidas'),
    bullet([
      { text: 'Datas Padronizadas (src/lib/dateFormat.ts): ', bold: true },
      { text: 'Todas as datas e horas exibidas ou editadas na UI devem usar o padrão dd/mm/aa hh:mm (24h) via formatDateTimeDDMMAAHHMM() e o componente DateTimeInput. Evitar parsing direto de strings YYYY-MM-DD via new Date() sem tratamento para não sofrer deslocamento de fuso horário.' },
    ]),
    bullet([
      { text: 'Sem Caixas Falsas em Textos Não Clicáveis: ', bold: true },
      { text: 'Tickers de moeda no carrossel e nas tabelas não devem ter aparência de botão (bordas/fundos de pill) quando não são interativos.' },
    ]),
    bullet([
      { text: 'Proibição de Diálogos Nativos do Navegador: ', bold: true },
      { text: 'Em iframes (como no AI Studio), window.alert(), window.confirm() e window.prompt() são bloqueados. Todas as confirmações, alertas de validação e criações rápidas de estratégia usam modais ou inputs inline React.' },
    ]),
    bullet([
      { text: 'Estilização de <select> no Modo Escuro: ', bold: true },
      { text: 'src/index.css força color-scheme: dark !important e background-color: #111726 !important em select, option e optgroup dentro de .dark para impedir que o sistema operacional renderize opções com texto claro em fundo branco.' },
    ]),
    bullet([
      { text: 'Recharts 3.8.1 ResponsiveContainer: ', bold: true },
      { text: 'No Recharts 3.8.1, initialDimension tem default { width: -1, height: -1 }, o que gera warnings contínuos no console antes do ResizeObserver disparar. Sempre informe initialDimension={{ width: 600, height: 240 }} (ou altura equivalente) em qualquer novo <ResponsiveContainer>.' },
    ]),
    bullet([
      { text: 'Tailwind CSS v4: ', bold: true },
      { text: 'Classes de v3 ou plugins não instalados (como animate-in, fade-in sem definição, zinc-850, red-450) são ignoradas ou causam erros. Use apenas tokens válidos do Tailwind v4 ou animações definidas em src/index.css (ex.: .animate-fade-in).' },
    ]),

    h1('6. Modelos de Dados, Persistência Local e Schema SQL'),
    h2('6.1 Chaves de Persistência no Navegador (localStorage)'),
    styledTable(
      ['Chave localStorage', 'Tipo', 'Comportamento e Regras'],
      [
        ['@kryp-terminal:trades', 'Trade[]', 'Operações da Trade Desk. Filtra prefixos mock- na carga inicial. Limpar grava [] explicitamente (não restaura dados padrão).'],
        ['@kryp-terminal:holds', 'Hold[]', 'Movimentações Spot (Compra/Venda). Filtra prefixos hold- na carga inicial. Limpar grava [] explicitamente.'],
        ['@kryp-terminal:institutions', 'Instituicao[]', 'Corretoras/carteiras. Garante presença de Quantfury e enriquece ícones legados. Credenciais podem estar criptografadas ({v:1, salt, iv, data}).'],
        ['@kryp-terminal:broker_accounts', 'BrokerAccount[]', 'Contas estendidas de corretora gerenciadas via actions/brokerAccounts.ts.'],
        ['@kryp-terminal:saldo-banca', 'number', 'Capital de referência da banca para cálculo de risco na Trade Desk (padrão inicial: 10000.00, editável pelo usuário).'],
        ['@kryp:theme', "'light' | 'dark'", 'Tema ativo da interface (padrão: dark).'],
        ['@kryp-terminal:vault_salt / has_master_password / password_verifier', 'string', 'Metadados do cofre criptográfico Web Crypto (salt Base64 de 16 bytes, flag booleana e verificador cifrado).'],
      ],
      [34, 16, 50]
    ),
    makeSpacer(100),

    h2('6.2 Contratos Principais (src/types.ts)'),
    p('A entidade Trade suporta direção Long/Short, até 6 alvos parciais/finais (alvo_1 .. alvo_6), taxa em USD e moeda da taxa, rastreamento de quantidade restante após parciais (quantidade_restante), estratégia e notas (onde o Diário Comportamental armazena JSON estruturado). A entidade Hold modela compras e vendas spot com valor_investido e até 3 alvos (alvo_1 .. alvo_3).'),
    h2('6.3 Schema Relacional PostgreSQL / Supabase (DBBlueprint.tsx)'),
    p('Para migração da persistência local para banco relacional em nuvem, o projeto já inclui ENUMs (trade_status, instituicao_tipo), tabelas public.instituicoes e public.trades com integridade referencial (FOREIGN KEY exchange REFERENCES instituicoes(nome) ON UPDATE CASCADE), precisão NUMERIC(20, 8), índices em user_id, moeda e status, além de políticas de Row Level Security (RLS) vinculadas a auth.uid().'),
    callout(
      'Nota para a Nova Equipe sobre Expansão do Schema SQL',
      'O script atual em DBBlueprint.tsx cria public.instituicoes e public.trades. Ao ativar o Supabase em produção para todas as entidades, lembre-se de criar também as tabelas public.holds e public.broker_accounts (já referenciadas em src/actions/holds.ts e src/actions/brokerAccounts.ts) com suas respectivas políticas RLS, além de adicionar as colunas tipo_operacao, estrategia, notas, moeda_taxa, quantidade_taxa e quantidade_restante na tabela public.trades.',
      'info'
    ),

    h1('7. Regras de Negócio e Motores Críticos'),
    h2('7.1 Pipeline de Cotações ao Vivo (src/lib/priceUpdater.ts e App.tsx)'),
    numbered('1ª tentativa: consulta pública na Binance Vision API (https://data-api.binance.vision/api/v3/ticker/24hr, timeout 4,5s) para todos os pares *USDT.', 'num-list-1'),
    numbered('2ª tentativa (fallback caso Binance Vision falhe): consulta Bitget Spot API (/bitget-api/api/v2/spot/market/tickers com fallback direto, timeout 4s).', 'num-list-1'),
    numbered('3ª tentativa (pontual): para até 14 ativos do portfólio ainda não encontrados, consulta Coinbase Spot (https://api.coinbase.com/v2/prices/{TICKER}-USD/spot).', 'num-list-1'),
    p([
      { text: 'Estabilidade do Ciclo de Atualização em App.tsx: ', bold: true },
      { text: 'showNotification é memoizada com useCallback e limpeza de timer via notificationTimerRef; refreshLivePrices utiliza trava de concorrência isRefreshingPricesRef e refs (coinPricesRef, portfolioCoinsRef); o useEffect inicial depende de portfolioCoinsKey (string serializada) em vez do array, impedindo loops infinitos de renderização e requisições. O intervalo automático roda a cada 45 segundos na barra superior e a cada 15 minutos no HoldDeskView.' },
    ]),

    h2('7.2 Matemática da Trade Desk e Position Sizing'),
    bullet([
      { text: 'Custo da Posição Aberta: ', bold: true },
      { text: '(preco_compra * quantidade) + taxa_corretora_usd.' },
    ]),
    bullet([
      { text: 'PnL em Aberto (Long / Short): ', bold: true },
      { text: 'Para Long, (cotacaoAtual - preco_compra) * quantidade - taxa; para Short, (preco_compra - cotacaoAtual) * quantidade - taxa.' },
    ]),
    bullet([
      { text: '3-Way Binding & Calculadora de Lote (NewTradeForm): ', bold: true },
      { text: 'Alterar Preço ou Quantidade recalcula o Valor Total e vice-versa. Na calculadora de risco, a quantidade sugerida é Risco_Maximo_USD / |Preco_Entrada - Stop_Loss|, exibindo stops de referência S1 (30%), S2 (70%) e S3 (100%).' },
    ]),
    bullet([
      { text: 'Validação Progressiva dos 6 Alvos: ', bold: true },
      { text: 'Em Long exige Alvo 1 < Alvo 2 < ... < Alvo 6 acima da entrada e Stop abaixo da entrada; em Short exige ordem inversa (Alvo 1 > ... > Alvo 6 abaixo da entrada e Stop acima).' },
    ]),
    bullet([
      { text: 'Barra de Track Visual: ', bold: true },
      { text: 'Mapeia proporcionalmente a posição da cotação atual entre S3 (Stop Loss) e os alvos configurados (A1..A6), posicionando o marcador ▲ (Long) ou ▼ (Short).' },
    ]),

    h2('7.3 Matemática do Portfólio Spot (HoldDeskView)'),
    p('O HoldDeskView consolida todas as transações por ticker (case-insensitive) e também mantém a quebra por corretora (brokerBreakdown). Para cada ativo, compras somam quantidade e valor_investido; vendas subtraem quantidade e reduzem proporcionalmente o custo acumulado para preservar o Preço Médio Ponderado: Preço Médio = Custo Acumulado Líquido / Quantidade Total Restante.'),

    h2('7.4 Motor de Alertas e Simulador de Mercado'),
    bullet([
      { text: 'PriceAlertsBanner & runValidationEngine: ', bold: true },
      { text: 'Cruza todos os trades com status "Aberto" contra coinPrices. Se Long e preço <= stop_loss (ou Short e preço >= stop_loss), sinaliza Stop Loss acionado; se atingir Alvo 1..6, identifica o maior alvo superado e marca se é Alvo Final (Alvo 6 ou último alvo definido). Permite encerramento unitário no banner ou em lote pelo botão Executar Fechamentos.' },
    ]),
    bullet([
      { text: 'MarketSimulator: ', bold: true },
      { text: 'Aplica variação percentual simulada por ticker sobre o preço de entrada e avalia regras de Trailing Stop / Auto-Breakeven: atingir Alvo 2 move o stop efetivo para o preço de entrada (Breakeven); Alvo 3 move para Alvo 1; Alvo 4 para Alvo 2; Alvo 5 para Alvo 3.' },
    ]),

    h1('8. Integrações de Corretoras e Segurança Criptográfica'),
    h2('8.1 Cofre de Credenciais com Senha Mestre (src/lib/cryptoStorage.ts)'),
    p('Quando o usuário configura uma Senha Mestre via MasterPasswordModal, nenhuma chave de API é gravada em texto claro no localStorage:'),
    bullet('Derivação de chave via PBKDF2 com SHA-256 e 310.000 iterações sobre salt aleatório de 16 bytes (@kryp-terminal:vault_salt).'),
    bullet('Cifragem simétrica AES-GCM de 256 bits com IV aleatório de 12 bytes (96 bits) por segredo cifrado.'),
    bullet('Formato persistido em api_key, api_secret e passphrase: string JSON { v: 1, salt, iv, data } em Base64.'),
    bullet('A Senha Mestre permanece apenas na variável volátil em memória sessionMasterPassword durante a sessão atual do navegador (nunca é gravada em storage ou logs).'),

    h2('8.2 Assinatura HMAC-SHA256 e Diagnóstico de APIs (exchangeApi.ts / brokerApi.ts)'),
    bullet([
      { text: 'Bitget v2 / OKX: ', bold: true },
      { text: 'Assinatura HMAC-SHA256 em Base64 sobre timestamp + METHOD + requestPath + body, com cabeçalhos ACCESS-KEY, ACCESS-SIGN, ACCESS-TIMESTAMP e ACCESS-PASSPHRASE. O offset de relógio é sincronizado via /bitget-api/api/v2/public/time para eliminar erros 40005.' },
    ]),
    bullet([
      { text: 'Binance / Bybit: ', bold: true },
      { text: 'Assinatura HMAC-SHA256 Hexadecimal sobre query string com timestamp compensado por getBinanceTimeOffset() e cabeçalho X-MBX-APIKEY.' },
    ]),
    bullet([
      { text: 'Tratamento Amigável de Erros Bitget: ', bold: true },
      { text: 'parseBitgetError() traduz códigos 40005, 40006, 40012, 40014, 40015, 40017, 40019, 40037 e 40072 em diagnósticos acionáveis na interface (ex.: restrição de IP, Passphrase de API vs senha de login, expiração de 90 dias).' },
    ]),

    h1('9. Checklist de Manutenção e Roadmap Recomendado'),
    h2('9.1 Boas Práticas para a Nova Equipe'),
    numbered('Sempre rode npm run lint (tsc --noEmit) e npm run build antes de publicar alterações; verifique se todos os chunks continuam abaixo de 500 kB.', 'num-list-2'),
    numbered('Mantenha todas as formatações de data passando por src/lib/dateFormat.ts (dd/mm/aa ou dd/mm/aa hh:mm).', 'num-list-2'),
    numbered('Nunca adicione window.alert, window.confirm ou console.warn recorrentes em hooks/efeitos de polling.', 'num-list-2'),
    numbered('Ao adicionar novos gráficos Recharts, configure minWidth={0} e initialDimension explícito no ResponsiveContainer.', 'num-list-2'),
    h2('9.2 Próximos Passos Técnicos Prioritários (Roadmap)'),
    styledTable(
      ['Prioridade', 'Iniciativa', 'Descrição Técnica'],
      [
        ['Alta', 'Backend Proxy para Produção', 'Criar servidor Express (server.ts com rotas /api/exchange/*) para substituir os proxies de desenvolvimento do vite.config.ts ao fazer deploy em produção.'],
        ['Alta', 'Persistência Cloud Supabase + Auth', 'Completar tabelas holds e broker_accounts no Supabase, habilitar tela de login e sincronizar estado localStorage <-> PostgreSQL.'],
        ['Média', 'Feeds WebSocket de Preços', 'Substituir polling REST de 45s por stream WebSocket (!miniTicker@arr) para atualização sub-segundo na Trade Desk e Carrossel.'],
        ['Média', 'Unificação de BrokerConnectionsView', 'Avaliar integração definitiva da visualização BrokerConnectionsView ao fluxo principal ou remoção de código morto caso substituída por InstitutionsManager + ExchangeSyncModal.'],
        ['Baixa', 'Testes Automatizados (Vitest)', 'Cobrir cálculos financeiros (PnL Long/Short, Preço Médio Ponderado Hold, Trailing Stop e criptografia AES-GCM) com suíte unitária.'],
      ],
      [14, 28, 58]
    ),
  ];

  return createHeaderFooterDoc(
    'CryptoTrack — Documentação Técnica de Engenharia (v1.3.0)',
    'CryptoTrack • Handover Técnico',
    children
  );
}

// ============================================================================
// 2. MANUAL DE INSTRUÇÕES DE USO PARA O USUÁRIO
// ============================================================================
export function buildUserManualDoc(): Document {
  const children: Array<Paragraph | Table> = [
    ...buildCover(
      'Manual de Instruções de Uso',
      'CryptoTrack — Guia Completo do Usuário',
      'Instruções passo a passo para gerenciar seu portfólio Spot, registrar e acompanhar operações de Trade, configurar alertas em tempo real, importar planilhas CSV e conectar suas corretoras com segurança.',
      [
        ['Aplicativo', 'CryptoTrack — Portfólio & Diário de Trades'],
        ['Versão do Manual', '1.3.0'],
        ['Público-Alvo', 'Traders ativos (Day/Swing Trade) e Investidores de Longo Prazo (Hold/DCA)'],
        ['Data de Atualização', '27/11/26'],
        ['Padrão de Datas no Sistema', 'dd/mm/aa (somente data) e dd/mm/aa hh:mm (data e hora)'],
      ]
    ),

    h1('1. Primeiros Passos e Visão Geral da Interface'),
    p(
      'Bem-vindo ao CryptoTrack! Este manual ensina como utilizar todas as ferramentas do sistema para acompanhar seus investimentos em criptomoedas com precisão profissional.'
    ),
    h2('1.1 Conhecendo as Áreas da Tela'),
    bullet([
      { text: 'Barra Lateral Esquerda (Menu): ', bold: true },
      { text: 'Permite navegar entre Visão Geral, Operações, Portfólio Spot e Configurações (Instituições, Dados e Schema SQL). No topo da barra lateral há o botão de Sol/Lua para alternar entre Modo Escuro e Modo Claro. Na parte inferior ficam os atalhos para Importar CSV e Baixar Modelo CSV.' },
    ]),
    bullet([
      { text: 'Barra Superior (Cabeçalho): ', bold: true },
      { text: 'Exibe o nome da tela atual, o indicador "Ao Vivo", o Carrossel de Cotações com os tokens do seu portfólio em tempo real, um ícone de atualização manual das cotações, o botão rápido "+ Nova Operação" e o botão de Recalcular/Validar cotações.' },
    ]),
    bullet([
      { text: 'Banner de Alertas de Execução: ', bold: true },
      { text: 'Aparece automaticamente no topo da área central sempre que uma moeda de uma operação aberta atinge o Stop Loss ou algum dos Alvos configurados.' },
    ]),
    makeSpacer(60),
    callout(
      'Entendendo as Cores do Sistema',
      'No CryptoTrack, Verde indica exclusivamente lucro/ganho ou operação Long (alta ▲), e Vermelho indica exclusivamente prejuízo/perda ou operação Short (baixa ▼). Botões gerais de ação (como Salvar, Registrar, Confirmar ou Nova Operação) aparecem sempre em Azul.',
      'info'
    ),

    h1('2. Visão Geral (Dashboard)'),
    p('A tela Visão Geral oferece um raio-x consolidado do seu desempenho nas operações registradas.'),
    bullet([
      { text: 'Cartão de Patrimônio (Topo): ', bold: true },
      { text: 'Mostra o valor consolidado atual, o resultado total em dólar e percentual, além dos três indicadores rápidos: Investido (capital alocado em operações abertas), Realizado (lucro/prejuízo já fechado) e Aberto (resultado flutuante das posições ativas).' },
    ]),
    bullet([
      { text: '4 Cartões de Métricas: ', bold: true },
      { text: 'Resultado Total ($), Taxa de Acerto (Win Rate com contagem de Vitórias e Derrotas), Capital Em Aberto (com número de posições) e Operações Totais.' },
    ]),
    bullet([
      { text: 'Gráfico Evolução do Saldo: ', bold: true },
      { text: 'Exibe a curva acumulada de resultados ao longo do tempo (datas no formato dd/mm/aa), acompanhada de dois indicadores profissionais: Drawdown Máximo (maior queda percentual a partir de um pico) e Profit Factor (razão entre lucro bruto e prejuízo bruto).' },
    ]),
    bullet([
      { text: 'Alocação por Ativo: ', bold: true },
      { text: 'Lista as moedas com posição aberta em ordem de peso financeiro, mostrando ícone, percentual do portfólio e barra de proporção.' },
    ]),

    h1('3. Registrando uma Nova Operação (+ Nova Operação)'),
    p('Clique em "+ Nova Operação" no menu lateral ou no topo da tela para abrir o formulário completo de Trade.'),
    h2('3.1 Passo a Passo do Cadastro'),
    numbered('Defina Data/Hora, Corretora (entre as instituições cadastradas) e o ticker do Ativo (ex.: BTC, ETH, SOL).', 'num-list-3'),
    numbered('Escolha a direção da operação: Long (lucra na alta ▲) ou Short (lucra na baixa ▼).', 'num-list-3'),
    numbered('Preencha Preço de Entrada, Quantidade ou Valor Total: os três campos são interligados automaticamente (3-Way Binding). Ao digitar dois deles, o terceiro é calculado na hora.', 'num-list-3'),
    numbered('Informe o Stop Loss e até 6 Alvos de Saída (Alvo 1 a Alvo 6). O sistema exibe automaticamente a distância percentual de cada nível e valida a ordem lógica (em Long, alvos crescentes acima da entrada; em Short, decrescentes abaixo da entrada).', 'num-list-3'),
    numbered('Opcionalmente, use a Calculadora de Risco/Lote para informar quanto deseja arriscar no máximo em dólar; o sistema calcula a quantidade exata compatível com a distância até o Stop Loss.', 'num-list-3'),
    numbered('Preencha a Taxa da Corretora (e moeda da taxa, se aplicável) e complete o Diário da Operação: escolha ou crie uma Estratégia, selecione sua Análise Pré-Trade, marque os itens de Disciplina, registre seu Estado Emocional e anote o Aprendizado.', 'num-list-3'),
    numbered('Clique em Registrar Operação. Se estiver editando um trade existente, clique em Salvar Alterações.', 'num-list-3'),

    h1('4. Mesa de Operações (Trade Desk)'),
    p('Na aba Operações, você acompanha todas as suas posições táticas em aberto e o histórico de trades encerrados.'),
    h2('4.1 Recursos da Tela'),
    bullet([
      { text: 'Saldo da Banca e Filtros: ', bold: true },
      { text: 'Você pode ajustar o Saldo da Banca de referência diretamente no painel superior e filtrar operações por moeda, corretora ou status (Todos, Aberto, Gain, Loss).' },
    ]),
    bullet([
      { text: 'Barra de Track Visual: ', bold: true },
      { text: 'Cada operação exibe uma barra horizontal indicando onde a cotação atual está em relação ao Stop Loss e aos Alvos 1 a 6, facilitando enxergar o quão perto o trade está da meta ou da proteção.' },
    ]),
    bullet([
      { text: 'Detalhes / Raio-X da Operação: ', bold: true },
      { text: 'Clique na linha ou no botão de detalhes para abrir o Raio-X completo com data/hora (dd/mm/aa hh:mm), grade dos 6 alvos, stop loss, taxas e notas do diário comportamental.' },
    ]),
    bullet([
      { text: 'Encerramento Parcial ou Total: ', bold: true },
      { text: 'Ao clicar para encerrar uma operação aberta, você escolhe o preço de saída e se deseja fechar 100% da posição ou apenas uma fração parcial (ex.: realizar 50% no Alvo 1). O lucro realizado é somado e a quantidade restante continua ativa.' },
    ]),
    bullet([
      { text: 'Gráfico de Equity por Ativo: ', bold: true },
      { text: 'Permite alternar entre a curva geral de todos os trades ou filtrar o desempenho histórico de uma criptomoeda específica, destacando o Melhor Trade e o Pior Trade.' },
    ]),

    h1('5. Portfólio Spot (Hold Desk) e Novos Aportes'),
    p('A aba Portfólio Spot é dedicada aos investimentos de longo prazo (acumulação / DCA), separados das operações de curto prazo da Trade Desk.'),
    h2('5.1 Visão Consolidada e Detalhamento por Corretora'),
    p('Na tabela principal, cada ativo aparece consolidado com seu ícone à esquerda do nome, Preço Médio Ponderado, Cotação Atual, Quantidade Total, Valor Investido, Valor Atual e Lucro/Prejuízo em dólar e percentual. Ao clicar em uma linha para expandir o detalhamento, o sistema mostra em quais corretoras suas unidades estão custodiadas e o saldo individual de cada uma.'),
    h2('5.2 Registrando um Novo Aporte ou Venda Spot'),
    numbered('Clique em "+ Novo Aporte" na tela do Portfólio Spot.', 'num-list-4'),
    numbered('Selecione Data/Hora, Corretora, Ativo e Tipo (Compra ou Venda).', 'num-list-4'),
    numbered('Preencha Cotação, Quantidade ou Valor Investido (o sistema calcula o terceiro campo automaticamente).', 'num-list-4'),
    numbered('Opcionalmente, defina até 3 Alvos de realização de longo prazo e anotações. Clique em Salvar Aporte.', 'num-list-4'),
    makeSpacer(60),
    p([
      { text: 'Atualização de Cotações Spot: ', bold: true },
      { text: 'O Portfólio Spot atualiza automaticamente os preços a cada 15 minutos e possui botão manual "Atualizar Preços" no topo da tela, além de botões de Exportar/Importar CSV e Limpar Holds.' },
    ]),

    h1('6. Alertas em Tempo Real e Simulador de Cotações'),
    h2('6.1 Banner de Alertas de Execução'),
    p('Sempre que uma cotação ao vivo cruza o Stop Loss ou atinge qualquer um dos Alvos (1 a 6) de uma operação aberta, um painel de Alertas aparece no topo da tela exibindo:'),
    bullet('Ativo, direção (Long/Short), corretora, preço de compra, preço do gatilho atingido, cotação atual e PnL estimado.'),
    bullet('Botão "Encerrar": finaliza imediatamente aquela operação no status correspondente (Gain ou Loss).'),
    bullet('Botão "Ver Mesa": leva você direto para a aba Operações.'),
    bullet('Botão "Executar Fechamentos": processa em lote todos os trades com gatilho atingido.'),
    bullet('Botão "Dispensar (X)": oculta o aviso temporariamente sem fechar a operação.'),
    h2('6.2 Simulador de Cotações'),
    p('Clique em "Simular Cotações" na barra lateral para ativar o modo de simulação. Utilize os controles deslizantes (sliders) de variação percentual por moeda para testar cenários de alta ou queda e observar o impacto imediato no patrimônio, no PnL e no acionamento de Trailing Stop / Breakeven.'),

    h1('7. Importação e Exportação de Dados via Planilha CSV'),
    p('Você pode cadastrar dezenas de operações de uma só vez usando planilhas CSV:'),
    numbered('Clique em "Baixar Modelo CSV" na parte inferior do menu lateral para obter a planilha com as colunas oficiais (data_hora, exchange, moeda, preco_compra, quantidade, taxa_corretora_usd, stop_loss, alvo_1..alvo_6, status, pnl_realizado, tipo_operacao, estrategia, notas).', 'num-list-5'),
    numbered('Preencha suas operações no Excel, Google Sheets ou editor CSV e salve em UTF-8 separado por vírgulas.', 'num-list-5'),
    numbered('Clique em "Importar CSV" no menu lateral, arraste o arquivo (também compatível com CSVs exportados diretamente da Binance), confira os registros na pré-visualização e clique em Confirmar Importação.', 'num-list-5'),

    h1('8. Configurações: Instituições, APIs e Senha Mestre'),
    p('No menu lateral, acesse Configurações > Instituições para cadastrar corretoras (CEX), exchanges descentralizadas (DEX), carteiras (Wallet) ou bancos.'),
    h2('8.1 Cadastrando Credenciais de API com Segurança'),
    bullet('Ao criar ou editar uma instituição, você pode informar API Key, API Secret e Passphrase (obrigatória para Bitget, OKX e KuCoin), além de escolher o ambiente (Produção Mainnet ou Testnet).'),
    bullet('Recomendação de Segurança: ao gerar chaves no site da sua corretora, ative APENAS permissão de Leitura (Read-Only). Nunca habilite permissão de Saque (Withdraw) ou Transferência.'),
    bullet('Senha Mestre (Cofre Criptografado): ao configurar uma Senha Mestre no terminal, suas chaves de API são protegidas no navegador com criptografia AES-GCM de 256 bits antes de serem salvas localmente.'),
    h2('8.2 Testando Conexão e Sincronizando Contas'),
    p('Clique em "Testar Conexão" para medir a latência e validar suas chaves. Depois, clique em "Sincronizar API" para abrir o assistente de importação, onde você pode escolher entre Saldos ou Histórico de Trades, filtrar por categoria de conta (Spot, Futuros, Bots, Funding, Earn), ocultar saldos irrisórios (< $1) e enviar os itens selecionados diretamente para a Mesa de Operações ou Portfólio Spot.'),
    makeSpacer(60),
    callout(
      'Dicas para Erros Comuns na Conexão com a Bitget / Corretoras',
      '1) Passphrase incorreta (40012 / 40017): informe a "Senha da API" criada junto com a chave, e não a senha de login da corretora. 2) IP restrito (40006): se sua internet usa IP dinâmico, configure a chave como "Sem restrição de IP" no painel da corretora. 3) Chave expirada (40019): chaves sem restrição de IP podem expirar após 90 dias na Bitget.',
      'warn'
    ),

    h1('9. Gerenciamento de Dados, Schema SQL e Perguntas Frequentes'),
    h2('9.1 Limpeza Segura de Dados (Configurações > Dados)'),
    p('Caso queira reiniciar seus registros com dados do zero, acesse Configurações > Dados. Você encontrará botões independentes para "Limpar Trades", "Limpar Holds" ou "Zerar Tudo", todos protegidos por janela de confirmação para evitar exclusões acidentais. Nesta mesma tela também estão disponíveis os botões para baixar este Manual e a Documentação Técnica em formato Word (.docx).'),
    h2('9.2 Schema SQL (Configurações > Schema SQL)'),
    p('Voltado para usuários avançados ou desenvolvedores que desejam conectar um banco PostgreSQL/Supabase próprio: permite visualizar e copiar com um clique o script SQL completo das tabelas do sistema.'),
    h2('9.3 Perguntas Frequentes (FAQ)'),
    styledTable(
      ['Dúvida Frequente', 'Resposta e Orientação'],
      [
        ['Onde meus dados ficam salvos?', 'No armazenamento local (LocalStorage) do seu navegador atual. Evite limpar dados de sites do navegador sem antes exportar seus registros em CSV.'],
        ['Por que algum token novo aparece sem cotação?', 'O carrossel busca preços ao vivo na Binance Vision, Bitget Spot e Coinbase. Moedas exclusivas de DEX ou muito recentes podem não estar listadas nessas fontes e exibem "—" até atualização manual.'],
        ['Por que existe um saldo inicial de 10.000,00 na aba Operações?', 'É apenas um valor inicial padrão de referência da banca para ajudar nos cálculos de gestão de risco. Você pode editá-lo livremente na própria aba Operações a qualquer momento.'],
        ['Onde vejo em qual corretora está cada criptomoeda do Spot?', 'Na tela principal do Portfólio Spot os valores aparecem consolidados por moeda. Basta clicar na linha do ativo para expandir o detalhamento por corretora.'],
      ],
      [34, 66]
    ),
  ];

  return createHeaderFooterDoc(
    'CryptoTrack — Manual de Instruções do Usuário (v1.3.0)',
    'CryptoTrack • Manual do Usuário',
    children
  );
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const typedBlob = new Blob([blob], { type: DOCX_MIME });
  const url = URL.createObjectURL(typedBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}

export async function downloadTechnicalDoc(): Promise<void> {
  const doc = buildTechnicalDoc();
  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, 'Documentacao_Tecnica_CryptoTrack.docx');
}

export async function downloadUserManualDoc(): Promise<void> {
  const doc = buildUserManualDoc();
  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, 'Manual_do_Usuario_CryptoTrack.docx');
}
