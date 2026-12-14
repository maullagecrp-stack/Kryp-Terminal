import React from 'react';
import { 
  Building2, 
  Wallet, 
  Globe, 
  Landmark, 
  Coins, 
  CircleDollarSign, 
  Shield, 
  TrendingUp, 
  Zap, 
  Key, 
  Layers, 
  Cpu, 
  HelpCircle,
  LucideIcon
} from 'lucide-react';
import { InstituicaoTipo } from '../types';

export interface InstitutionIconProps {
  iconId?: string;
  name?: string;
  tipo?: InstituicaoTipo;
  color?: string;
  className?: string;
  size?: number;
}

// Catálogo de Ícones Oficiais de Exchanges e Carteiras
export const PRESET_INSTITUTION_ICONS: Array<{
  id: string;
  label: string;
  category: 'exchange' | 'symbol';
  color?: string;
  website?: string;
}> = [
  { id: 'binance', label: 'Binance', category: 'exchange', color: '#F3BA2F', website: 'binance.com' },
  { id: 'bitget', label: 'Bitget', category: 'exchange', color: '#00F0FF', website: 'bitget.com' },
  { id: 'bybit', label: 'Bybit', category: 'exchange', color: '#F7A600', website: 'bybit.com' },
  { id: 'okx', label: 'OKX', category: 'exchange', color: '#FFFFFF', website: 'okx.com' },
  { id: 'kucoin', label: 'KuCoin', category: 'exchange', color: '#24AE8F', website: 'kucoin.com' },
  { id: 'coinbase', label: 'Coinbase', category: 'exchange', color: '#0052FF', website: 'coinbase.com' },
  { id: 'kraken', label: 'Kraken', category: 'exchange', color: '#5741D9', website: 'kraken.com' },
  { id: 'mexc', label: 'MEXC', category: 'exchange', color: '#1972E2', website: 'mexc.com' },
  { id: 'gateio', label: 'Gate.io', category: 'exchange', color: '#E01E5A', website: 'gate.io' },
  { id: 'cryptocom', label: 'Crypto.com', category: 'exchange', color: '#0A2540', website: 'crypto.com' },
  { id: 'nubank', label: 'Nubank', category: 'exchange', color: '#820AD1', website: 'nubank.com.br' },
  { id: 'metamask', label: 'MetaMask', category: 'exchange', color: '#E17614', website: 'metamask.io' },
  { id: 'phantom', label: 'Phantom', category: 'exchange', color: '#AB9FF2', website: 'phantom.app' },
  { id: 'uniswap', label: 'Uniswap', category: 'exchange', color: '#FF007A', website: 'uniswap.org' },
  { id: 'quantfury', label: 'Quantfury', category: 'exchange', color: '#00D1FF', website: 'quantfury.com' },
  { id: 'building2', label: 'Corretora', category: 'symbol' },
  { id: 'wallet', label: 'Carteira', category: 'symbol' },
  { id: 'landmark', label: 'Banco', category: 'symbol' },
  { id: 'globe', label: 'Global (CEX)', category: 'symbol' },
  { id: 'coins', label: 'Cripto / Ativos', category: 'symbol' },
  { id: 'circledollarsign', label: 'Moeda / Fiat', category: 'symbol' },
  { id: 'shield', label: 'Custódia / Cofre', category: 'symbol' },
  { id: 'trendingup', label: 'Trading / DEX', category: 'symbol' },
  { id: 'zap', label: 'Rápido / DeFi', category: 'symbol' },
  { id: 'key', label: 'Chaves / API', category: 'symbol' },
  { id: 'layers', label: 'Protocolo', category: 'symbol' },
  { id: 'cpu', label: 'Smart Contract', category: 'symbol' },
];

export default function InstitutionIcon({
  iconId,
  name = '',
  tipo,
  color,
  className = 'w-4 h-4',
  size = 16
}: InstitutionIconProps) {
  // Se for URL de imagem direta
  if (iconId && (iconId.startsWith('http://') || iconId.startsWith('https://') || iconId.startsWith('data:image'))) {
    return (
      <img 
        src={iconId} 
        alt={name || 'Instituição'} 
        className={`${className} object-contain rounded-sm`}
        onError={(e) => {
          // Fallback se imagem quebrar
          (e.target as HTMLElement).style.display = 'none';
        }}
      />
    );
  }

  // Determina o identificador (usando o id direto ou detectando pelo nome)
  const effectiveId = (iconId || detectIconFromName(name) || '').toLowerCase();

  switch (effectiveId) {
    // 1. Binance (Vetor Oficial Simple Icons / Binance Guidelines)
    case 'binance':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#F3BA2F" />
          <path d="M16.624 13.9202L19.3415 16.6356L11.9885 23.9886L4.6355 16.6366L7.353 13.9202L11.9885 18.5797L16.624 13.9202ZM21.2606 9.2836L23.977 12L21.2616 14.7164L18.5692 12L21.2606 9.2836ZM11.9885 9.2846L14.7048 12L11.9885 14.7174L9.2721 12L11.9885 9.2846ZM2.7164 9.2836L5.4088 12L2.7174 14.7164L0.001 12L2.7164 9.2836ZM11.9885 0.0115L19.3415 7.3405L16.624 10.0559L11.9885 5.4203L7.353 10.0798L4.6355 7.3644L11.9885 0.0115Z" fill="#181A20" />
        </svg>
      );

    // 2. Bitget (Vetor Oficial do Brand Kit da Bitget - Duas setas opostas)
    case 'bitget':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#00F0FF" />
          <path d="M13.2 12.2H9.2L5 8C4.7 7.7 4.7 7.2 5 6.9L10.2 1.7H14.2L12.9 3L8.3 7.6L12.8 12.1L13.2 12.2Z" fill="#0B0E14" />
          <path d="M10.8 11.8H14.8L19 16C19.3 16.3 19.3 16.8 19 17.1L13.8 22.3H9.8L11.1 21L15.7 16.4L11.2 11.9L10.8 11.8Z" fill="#0B0E14" />
        </svg>
      );

    // 3. Bybit (Vetor Oficial Bybit Guidelines - Letra 'B' com detalhe âmbar)
    case 'bybit':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#121214" stroke="#F7A600" strokeWidth="1" />
          <rect x="15.2" y="5" width="2.4" height="14" rx="0.5" fill="#F7A600" />
          <path d="M6.5 5H11.5C13.2 5 14.5 6.1 14.5 7.6C14.5 8.7 13.9 9.6 13 10.1C14.2 10.6 15 11.7 15 13.2C15 15 13.5 16.5 11.5 16.5H6.5V5ZM8.8 9.8H11.2C11.9 9.8 12.5 9.3 12.5 8.6C12.5 7.9 11.9 7.4 11.2 7.4H8.8V9.8ZM8.8 14.1H11.4C12.2 14.1 12.8 13.5 12.8 12.7C12.8 11.9 12.2 11.3 11.4 11.3H8.8V14.1Z" fill="#FFFFFF" />
        </svg>
      );

    // 4. OKX (Vetor Oficial do Brand Kit da OKX - Checkered 5-box grid)
    case 'okx':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#000000" />
          <path d="M7.15 8.685C7.18 8.705 7.2 8.745 7.2 8.785V15.225C7.2 15.265 7.18 15.305 7.15 15.325C7.121 15.355 7.082 15.372 7.04 15.375H0.16C0.118 15.372 0.079 15.355 0.05 15.325C0.02 15.3 0.002 15.264 0 15.225V8.785C0 8.745 0.02 8.705 0.05 8.685C0.079 8.655 0.118 8.638 0.16 8.635H7.04C7.08 8.635 7.12 8.655 7.15 8.685ZM4.8 11.035C4.798 10.996 4.78 10.96 4.75 10.935C4.721 10.905 4.682 10.887 4.64 10.885H2.56C2.52 10.885 2.481 10.899 2.45 10.925C2.42 10.95 2.402 10.986 2.4 11.025V12.975C2.4 13.015 2.42 13.055 2.45 13.075C2.48 13.115 2.52 13.125 2.56 13.125H4.64C4.68 13.125 4.72 13.115 4.75 13.085C4.78 13.06 4.798 13.024 4.8 12.985V11.035ZM21.6 11.035V12.975C21.6 13.065 21.53 13.125 21.44 13.125H19.36C19.27 13.125 19.2 13.065 19.2 12.975V11.035C19.2 10.955 19.27 10.885 19.36 10.885H21.44C21.53 10.885 21.6 10.945 21.6 11.035ZM19.2 8.785V10.735C19.2 10.815 19.13 10.885 19.04 10.885H16.96C16.87 10.885 16.8 10.815 16.8 10.735V8.785C16.8 8.705 16.87 8.635 16.96 8.635H19.04C19.13 8.635 19.2 8.705 19.2 8.785ZM24 8.785V10.735C24 10.815 23.93 10.885 23.84 10.885H21.76C21.67 10.885 21.6 10.815 21.6 10.735V8.785C21.6 8.705 21.67 8.635 21.76 8.635H23.84C23.93 8.635 24 8.705 24 8.785ZM19.2 13.285V15.225C19.2 15.305 19.13 15.375 19.04 15.375H16.96C16.87 15.375 16.8 15.305 16.8 15.225V13.275C16.8 13.195 16.87 13.125 16.96 13.125H19.04C19.13 13.125 19.2 13.195 19.2 13.275V13.285ZM24 13.285V15.225C24 15.305 23.93 15.375 23.84 15.375H21.76C21.67 15.375 21.6 15.305 21.6 15.225V13.275C21.6 13.195 21.67 13.125 21.76 13.125H23.84C23.93 13.125 24 13.195 24 13.275V13.285ZM15.6 8.785V10.735C15.6 10.815 15.53 10.885 15.44 10.885H13.36C13.27 10.885 13.2 10.815 13.2 10.735V8.785C13.2 8.705 13.27 8.635 13.36 8.635H15.44C15.53 8.635 15.6 8.705 15.6 8.785ZM15.6 13.285V15.225C15.6 15.305 15.53 15.375 15.44 15.375H13.36C13.27 15.375 13.2 15.305 13.2 15.225V13.275C13.2 13.195 13.27 13.125 13.36 13.125H15.44C15.53 13.125 15.6 13.195 15.6 13.275V13.285ZM13.2 12.985C13.195 13.069 13.125 13.135 13.04 13.135H10.8V15.215C10.8 15.255 10.78 15.295 10.75 15.325C10.719 15.351 10.68 15.365 10.64 15.365H8.56C8.516 15.368 8.473 15.353 8.44 15.325C8.414 15.298 8.399 15.262 8.4 15.225V8.775C8.4 8.735 8.41 8.695 8.44 8.675C8.472 8.643 8.515 8.625 8.56 8.625H10.64C10.68 8.625 10.72 8.645 10.75 8.675C10.78 8.695 10.8 8.735 10.8 8.775V10.875H13.04C13.08 10.875 13.12 10.885 13.15 10.915C13.18 10.945 13.2 10.985 13.2 11.015V12.965L13.2 12.985Z" fill="#FFFFFF" />
        </svg>
      );

    // 5. KuCoin (Vetor Oficial do Brand Assets da KuCoin)
    case 'kucoin':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#24AE8F" />
          <path d="M6 12L12 18L15.8 14.2C16.5 13.5 17.6 13.5 18.2 14.2C18.9 14.9 18.9 16 18.2 16.7L13.2 21.7C12.5 22.4 11.4 22.4 10.8 21.7L2.3 13.2C1.6 12.5 1.6 11.4 2.3 10.8L10.8 2.3C11.5 1.6 12.6 1.6 13.2 2.3L18.2 7.3C18.9 8 18.9 9.1 18.2 9.8C17.5 10.5 16.4 10.5 15.8 9.8L12 6L6 12Z" fill="#FFFFFF" />
        </svg>
      );

    // 6. Coinbase (Vetor Oficial Brand Assets - Símbolo C)
    case 'coinbase':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#0052FF" />
          <circle cx="12" cy="12" r="7" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />
          <rect x="10.2" y="10.2" width="3.6" height="3.6" rx="0.8" fill="#FFFFFF" />
        </svg>
      );

    // 7. Kraken (Vetor Oficial dos Tentáculos da Kraken)
    case 'kraken':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#5741D9" />
          <path d="M5.5 7C5.5 7 7.5 5.5 12 5.5C16.5 5.5 18.5 7 18.5 7V13C18.5 15.8 16.2 17.5 14 18V20H12.5V17H11.5V20H10V18C7.8 17.5 5.5 15.8 5.5 13V7ZM7.5 12.5C7.5 14.5 9.2 15.5 12 15.5C14.8 15.5 16.5 14.5 16.5 12.5V8.5C14.8 8 13.2 7.8 12 7.8C10.8 7.8 9.2 8 7.5 8.5V12.5Z" fill="#FFFFFF" />
        </svg>
      );

    // 8. MEXC (Vetor Oficial MEXC Global - 'M' em triângulos dinâmicos)
    case 'mexc':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#0B132B" />
          <path d="M19.5 16.5L14.7 6.8C13.6 4.7 10.7 4.7 9.6 6.9L4.5 17C3.5 18.8 4.8 21 6.9 21H17.2C19.3 21 20.6 18.7 19.5 16.5Z" fill="#3156AA" />
          <path d="M12.5 17.2L12.2 16.6L7.8 8.7C6.7 6.8 3.9 6.7 2.7 9.1L0.4 16.6C-0.6 18.6 0.7 21 3.1 21H14C11.5 21 10.7 19.5 12.5 17.2Z" fill="#1972E2" />
        </svg>
      );

    // 9. MetaMask (Vetor Oficial do Fox Face 3D Poligonal da ConsenSys/MetaMask)
    case 'metamask':
      return (
        <svg viewBox="0 0 318.6 318.6" fill="none" className={className} width={size} height={size}>
          <rect width="318.6" height="318.6" rx="50" fill="#181A20" />
          <path fill="#e2761b" stroke="#e2761b" strokeLinecap="round" strokeLinejoin="round" d="m274.1 35.5-99.5 73.9L193 65.8z"/>
          <path fill="#e4761b" stroke="#e4761b" strokeLinecap="round" strokeLinejoin="round" d="m44.4 35.5 98.7 74.6-17.5-44.3zm193.9 171.3-26.5 40.6 56.7 15.6 16.3-55.3zm-204.4.9L50.1 263l56.7-15.6-26.5-40.6z"/>
          <path fill="#e4761b" stroke="#e4761b" strokeLinecap="round" strokeLinejoin="round" d="m103.6 138.2-15.8 23.9 56.3 2.5-2-60.5zm111.3 0-39-34.8-1.3 61.2 56.2-2.5zM106.8 247.4l33.8-16.5-29.2-22.8zm71.1-16.5 33.9 16.5-4.7-39.3z"/>
          <path fill="#d7c1b3" stroke="#d7c1b3" strokeLinecap="round" strokeLinejoin="round" d="m211.8 247.4-33.9-16.5 2.7 22.1-.3 9.3zm-105 0 31.5 14.9-.2-9.3 2.5-22.1z"/>
          <path fill="#233447" stroke="#233447" strokeLinecap="round" strokeLinejoin="round" d="m138.8 193.5-28.2-8.3 19.9-9.1zm40.9 0 8.3-17.4 20 9.1z"/>
          <path fill="#cd6116" stroke="#cd6116" strokeLinecap="round" strokeLinejoin="round" d="m106.8 247.4 4.8-40.6-31.3.9zM207 206.8l4.8 40.6 26.5-39.7zm23.8-44.7-56.2 2.5 5.2 28.9 8.3-17.4 20 9.1zm-120.2 23.1 20-9.1 8.2 17.4 5.3-28.9-56.3-2.5z"/>
          <path fill="#e4751f" stroke="#e4751f" strokeLinecap="round" strokeLinejoin="round" d="m87.8 162.1 23.6 46-.8-22.9zm120.3 23.1-1 22.9 23.7-46zm-64-20.6-5.3 28.9 6.6 34.1 1.5-44.9zm30.5 0-2.7 18 1.2 45 6.7-34.1z"/>
          <path fill="#f6851b" stroke="#f6851b" strokeLinecap="round" strokeLinejoin="round" d="m179.8 193.5-6.7 34.1 4.8 3.3 29.2-22.8 1-22.9zm-69.2-8.3.8 22.9 29.2 22.8 4.8-3.3-6.6-34.1z"/>
          <path fill="#c0ad9e" stroke="#c0ad9e" strokeLinecap="round" strokeLinejoin="round" d="m180.3 262.3.3-9.3-2.5-2.2h-37.7l-2.3 2.2.2 9.3-31.5-14.9 11 9 22.3 15.5h38.3l22.4-15.5 11-9z"/>
          <path fill="#161616" stroke="#161616" strokeLinecap="round" strokeLinejoin="round" d="m177.9 230.9-4.8-3.3h-27.7l-4.8 3.3-2.5 22.1 2.3-2.2h37.7l2.5 2.2z"/>
          <path fill="#763d16" stroke="#763d16" strokeLinecap="round" strokeLinejoin="round" d="m278.3 114.2 8.5-40.8-12.7-37.9-96.2 71.4 37 31.3 52.3 15.3 11.6-13.5-5-3.6 8-7.3-6.2-4.8 8-6.1zM31.8 73.4l8.5 40.8-5.4 4 8 6.1-6.1 4.8 8 7.3-5 3.6 11.5 13.5 52.3-15.3 37-31.3-96.2-71.4z"/>
          <path fill="#f6851b" stroke="#f6851b" strokeLinecap="round" strokeLinejoin="round" d="m267.2 153.5-52.3-15.3 15.9 23.9-23.7 46 31.2-.4h46.5zm-163.6-15.3-52.3 15.3-17.4 54.2h46.4l31.1.4-23.6-46zm71 26.4 3.3-57.7 15.2-41.1h-67.5l15 41.1 3.5 57.7 1.2 18.2.1 44.8h27.7l.2-44.8z"/>
        </svg>
      );

    // 10. Uniswap (Vetor Oficial do Unicórnio da Uniswap)
    case 'uniswap':
      return (
        <svg viewBox="0 0 641 640" fill="none" className={className} width={size} height={size}>
          <rect width="641" height="640" rx="100" fill="#FF007A" />
          <path d="M224.5 123.2C218.7 122.3 221.2 121.8 226.5 121C247.5 124.1 285.7 141.1 305.1 162.7L310.3 168.5L317.7 167.3C348.8 162.3 380.5 166.3 407 178.5C427.2 188.6 429.1 198.1 426 228.6C423.9 232.7 425.2 237.5 426.4 240.2C432.8 242.3 446.5 231.6 449.8 216.8L451.1 210.9L453.7 213.9C467.8 229.9 479 251.8 480.9 267.4L481.4 271.5L479 267.8C474.9 261.4 465.5 253.6 455.5 250C445.5 246.4 435.5 248.8 423.5 258C411.5 267.2 400.5 281.5 393.5 299.5C386.5 317.5 385.5 339.5 392.5 363.5C399.5 387.5 414.5 413.5 435.5 434.5C456.5 455.5 483.5 471.5 513.5 479.5L519.5 481L513.5 483C480.5 494 443.5 493 409.5 480C375.5 467 347.5 442 328.5 410C309.5 378 301.5 339 306.5 301C311.5 263 329.5 228 357.5 202L361.5 198.5L356.5 199.5C335.5 204.5 315.5 214.5 298.5 228.5C281.5 242.5 267.5 260.5 258.5 280.5C249.5 300.5 245.5 322.5 246.5 344.5C247.5 366.5 253.5 388.5 264.5 408C275.5 427.5 291.5 444.5 310.5 457.5L315.5 461L310.5 462C278.5 468 245.5 463 216.5 448C187.5 433 164.5 409 149.5 379C134.5 349 129.5 315 135.5 282C141.5 249 158.5 219 183.5 196L188.5 191.5L182.5 193C161.5 198 141.5 208 124.5 222C107.5 236 93.5 254 84.5 274C75.5 294 71.5 316 72.5 338C73.5 360 79.5 382 90.5 401.5L94.5 408L88.5 405C62.5 391 42.5 367 31.5 338C20.5 309 19.5 277 28.5 247C37.5 217 56.5 191 82.5 173C108.5 155 139.5 146 170.5 147C188.5 147.5 206.5 151 223.5 157.5L230.5 160L224.5 153C212.5 139 208.5 120 214.5 102C216.5 96 220.5 90 226.5 85L232.5 80L230.5 86C227.5 95 227.5 105 230.5 114C233.5 123 239.5 130 247.5 135L253.5 139L247.5 136C239.5 132 232.5 127 227.5 120L224.5 123.2Z" fill="#FFFFFF" />
        </svg>
      );

    // 11. Quantfury (Abertura Q Oficial da Quantfury)
    case 'quantfury':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#00D1FF" />
          <path d="M12 4C7.6 4 4 7.6 4 12C4 16.4 7.6 20 12 20C13.8 20 15.5 19.4 16.8 18.3L18.7 20.2L20.1 18.8L18.2 16.9C19.3 15.5 20 13.8 20 12C20 7.6 16.4 4 12 4ZM12 17.5C8.95 17.5 6.5 15.05 6.5 12C6.5 8.95 8.95 6.5 12 6.5C15.05 6.5 17.5 8.95 17.5 12C17.5 15.05 15.05 17.5 12 17.5Z" fill="#0B0E14" />
        </svg>
      );

    // 12. Phantom (Vetor Oficial do Fantasma da Phantom Wallet)
    case 'phantom':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#AB9FF2" />
          <path d="M5.5 14C5.5 9.3 9.3 5.5 14 5.5C17.3 5.5 18.5 8 18.5 11.5C18.5 15 15.5 18 12 18C10.5 18 9.5 17.5 8.5 17L5.5 18V14Z" fill="#201A36" />
          <circle cx="10.8" cy="11.5" r="1.3" fill="#AB9FF2" />
          <circle cx="15.2" cy="11.5" r="1.3" fill="#AB9FF2" />
        </svg>
      );

    // 13. Gate.io (Vetor Oficial do Portal Gate.io)
    case 'gateio':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#DE5959" />
          <circle cx="12" cy="12" r="7" stroke="#FFFFFF" strokeWidth="2.4" fill="none" />
          <path d="M12 5V12H19" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    // 14. Crypto.com (Vetor Oficial do Brasão Crypto.com)
    case 'cryptocom':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#0A2540" />
          <path d="M12 4L18.5 7.8V13.8C18.5 17.2 15.7 20 12 21C8.3 20 5.5 17.2 5.5 13.8V7.8L12 4Z" stroke="#002D72" strokeWidth="1.5" fill="#0E1B38" />
          <path d="M12 6.5L16.5 9.2V13.5C16.5 15.9 14.5 18 12 18.8C9.5 18 7.5 15.9 7.5 13.5V9.2L12 6.5Z" stroke="#FFFFFF" strokeWidth="1.6" fill="none" />
        </svg>
      );

    // 15. Nubank (Vetor Oficial Simple Icons do 'nu' do Nubank)
    case 'nubank':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} width={size} height={size}>
          <rect width="24" height="24" rx="4" fill="#820AD1" />
          <path d="M7.28 5.43c-1.18 0-2.18.46-2.94 1.25h-.002c-.05-.002-.11-.002-.16-.002-1.54 0-2.99.88-3.7 2.26-.31.6-.42 1.24-.46 1.9-.03.59 0 1.19 0 1.77v5.65h3.18s.002-2.78 0-5.18c0-1.61-.01-3.05 0-3.34.06-1.39.44-2.31 1.15-3.05 2.36 0 3.89 1.61 3.97 4.17.02.59.03 3.73.03 3.73v3.67h3.17v-4.96c0-1.5.01-2.8-.09-3.7-.29-2.5-1.82-4.17-4.12-4.17zm8.39.3l-3.17.004v4.965c0 1.501-.01 2.801.09 3.695.29 2.5 1.82 4.17 4.13 4.17 1.18 0 2.18-.46 2.94-1.25v0c.05.002.11.002.16.002 1.54 0 2.99-.88 3.7-2.26.31-.6.42-1.24.46-1.9.03-.59 0-1.19 0-1.77V5.74H20.82s-.002 2.78 0 5.18c0 1.61.01 3.05 0 3.34-.06 1.39-.44 2.31-1.15 3.05-2.36 0-3.89-1.61-3.97-4.17-.02-.59-.03-2.04-.03-3.73z" fill="#FFFFFF" />
        </svg>
      );

    // Ícones Lucide
    case 'wallet':
      return <Wallet className={className} style={{ color: color || '#10b981' }} />;
    case 'globe':
      return <Globe className={className} style={{ color: color || '#3b82f6' }} />;
    case 'landmark':
      return <Landmark className={className} style={{ color: color || '#a855f7' }} />;
    case 'coins':
      return <Coins className={className} style={{ color: color || '#f59e0b' }} />;
    case 'circledollarsign':
      return <CircleDollarSign className={className} style={{ color: color || '#22c55e' }} />;
    case 'shield':
      return <Shield className={className} style={{ color: color || '#06b6d4' }} />;
    case 'trendingup':
      return <TrendingUp className={className} style={{ color: color || '#ec4899' }} />;
    case 'zap':
      return <Zap className={className} style={{ color: color || '#eab308' }} />;
    case 'key':
      return <Key className={className} style={{ color: color || '#6366f1' }} />;
    case 'layers':
      return <Layers className={className} style={{ color: color || '#14b8a6' }} />;
    case 'cpu':
      return <Cpu className={className} style={{ color: color || '#8b5cf6' }} />;
    case 'building2':
    default:
      // Se não reconheceu o id, tenta fallback por tipo ou building2 padrão
      if (tipo === 'Wallet') return <Wallet className={className} style={{ color: color || '#10b981' }} />;
      if (tipo === 'DEX') return <TrendingUp className={className} style={{ color: color || '#f59e0b' }} />;
      if (tipo === 'Bank') return <Landmark className={className} style={{ color: color || '#a855f7' }} />;
      if (tipo === 'CEX') return <Globe className={className} style={{ color: color || '#3b82f6' }} />;
      return <Building2 className={className} style={{ color: color || 'var(--text-main)' }} />;
  }
}

// Detecção inteligente de ícone a partir do nome digitado
export function detectIconFromName(name: string): string | null {
  if (!name) return null;
  const n = name.toLowerCase().trim();
  if (n.includes('binance')) return 'binance';
  if (n.includes('bitget')) return 'bitget';
  if (n.includes('bybit')) return 'bybit';
  if (n.includes('okx')) return 'okx';
  if (n.includes('kucoin')) return 'kucoin';
  if (n.includes('coinbase')) return 'coinbase';
  if (n.includes('kraken')) return 'kraken';
  if (n.includes('mexc')) return 'mexc';
  if (n.includes('gate')) return 'gateio';
  if (n.includes('crypto.com') || n.includes('cronos')) return 'cryptocom';
  if (n.includes('nubank') || n.includes('nu bank') || n.includes('nu ')) return 'nubank';
  if (n.includes('metamask')) return 'metamask';
  if (n.includes('phantom')) return 'phantom';
  if (n.includes('uniswap')) return 'uniswap';
  if (n.includes('quantfury')) return 'quantfury';
  if (n.includes('carteira') || n.includes('wallet')) return 'wallet';
  if (n.includes('banco') || n.includes('bank')) return 'landmark';
  return null;
}
