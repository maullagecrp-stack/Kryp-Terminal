export interface TrackNode {
  label: string;
  price: number;
  tipo: 'stop' | 'entrada' | 'alvo';
  xPercent: number;
  reached: boolean;
}

export interface TradeTrackInput {
  compra: number;
  cotacao: number;
  stopLoss?: number | null;
  targets?: Array<number | null | undefined>;
  direcao: 'LONG' | 'SHORT';
  status?: string;
  pnl?: number;
  quantidade?: number;
  alavancagem?: number;
  precoSaida?: number | null;
}

export interface TradeTrackResult {
  nodes: TrackNode[];
  entryPercent: number;
  markerPercent: number;
  tone: 'stop' | 'entry' | 'profit' | 'neutral';
  statusLabel: string;
  priceChangePct: number;
  hasStop: boolean;
  hasTargets: boolean;
}

const clamp = (val: number, min: number, max: number) => Math.min(max, Math.max(min, val));

const formatPctSigned = (val: number) => `${val >= 0 ? '+' : ''}${val.toFixed(1)}%`;

export function calculateTradeTrack(input: TradeTrackInput): TradeTrackResult {
  const compra = Number(input.compra) || 0;
  const direcao = input.direcao === 'SHORT' ? 'SHORT' : 'LONG';
  const isShort = direcao === 'SHORT';
  const stopLoss = Number(input.stopLoss) || 0;
  const hasStop = stopLoss > 0;
  const statusUpper = (input.status || 'ABERTO').toUpperCase();
  const isOpen = statusUpper === 'ABERTO' || statusUpper === 'OPEN';

  // Resolve reference price: live cotacao when open, explicit exit price or PnL-implied exit price when closed
  let refPrice = Number(input.cotacao) || compra;
  if (!isOpen) {
    if (input.precoSaida && Number(input.precoSaida) > 0) {
      refPrice = Number(input.precoSaida);
    } else if (compra > 0 && input.quantidade && input.quantidade > 0 && input.pnl !== undefined && input.pnl !== 0) {
      const mult = input.alavancagem && input.alavancagem > 1 ? input.alavancagem : 1;
      const unitDelta = Number(input.pnl) / (Number(input.quantidade) * mult);
      const implied = isShort ? compra - unitDelta : compra + unitDelta;
      if (implied > 0 && Number.isFinite(implied)) {
        refPrice = implied;
      }
    }
  }

  const rawPct = compra > 0 && refPrice > 0 ? ((refPrice - compra) / compra) * 100 : 0;
  const priceChangePct = isShort ? -rawPct : rawPct;

  const signedMove = (price: number) => (isShort ? compra - price : price - compra);
  const currentMove = compra > 0 ? signedMove(refPrice) : 0;

  // Collect valid targets in the profit direction, preserving A1..A6 labels
  const rawTargets = (input.targets || []).slice(0, 6);
  const validTargets = rawTargets
    .map((p, idx) => ({
      label: `A${idx + 1}`,
      price: Number(p) || 0,
      move: compra > 0 && Number(p) > 0 ? signedMove(Number(p)) : 0,
    }))
    .filter((t) => t.price > 0 && t.move > 0)
    .sort((a, b) => a.move - b.move);

  const hasTargets = validTargets.length > 0;
  const stopMove = hasStop && compra > 0 ? signedMove(stopLoss) : null;
  const hasDownsideStop = stopMove !== null && stopMove < 0;
  const hasTrailingStop = stopMove !== null && stopMove >= 0;

  // Case A: No downside stop and no targets -> symmetric scale around Entry (50%)
  if (!hasDownsideStop && !hasTargets) {
    const absPct = Math.max(10, Math.ceil(Math.abs(priceChangePct) * 1.25));
    const maxMove = compra > 0 ? (compra * absPct) / 100 : 1;
    const minMove = -maxMove;
    const entryPercent = 50;
    const markerPercent = clamp(((currentMove - minMove) / (maxMove - minMove)) * 100, 0, 100);

    const nodes: TrackNode[] = [
      { label: 'E', price: compra, tipo: 'entrada', xPercent: entryPercent, reached: true },
    ];
    if (hasTrailingStop && stopMove <= maxMove) {
      const slX = clamp(((stopMove - minMove) / (maxMove - minMove)) * 100, 52, 95);
      nodes.push({
        label: 'SL+',
        price: stopLoss,
        tipo: 'stop',
        xPercent: slX,
        reached: currentMove >= stopMove,
      });
    }

    let tone: TradeTrackResult['tone'] = 'entry';
    if (!isOpen) {
      tone = statusUpper === 'WIN' ? 'profit' : statusUpper === 'LOSS' ? 'stop' : 'neutral';
    } else if (Math.abs(priceChangePct) >= 0.05) {
      tone = currentMove > 0 ? 'profit' : 'stop';
    }

    const statusLabel =
      Math.abs(priceChangePct) < 0.05
        ? 'Na entrada (0.0%)'
        : `Sem metas · ${formatPctSigned(priceChangePct)}`;

    return {
      nodes,
      entryPercent,
      markerPercent,
      tone,
      statusLabel,
      priceChangePct,
      hasStop,
      hasTargets: false,
    };
  }

  // Case B: Real downside Stop Loss and/or Targets exist
  const firstTargetMove = hasTargets ? validTargets[0].move : 0;
  const lastTargetMove = hasTargets ? validTargets[validTargets.length - 1].move : 0;

  const minMove = hasDownsideStop
    ? (stopMove as number)
    : -Math.max(
        compra * 0.05,
        (firstTargetMove || compra * 0.1) * 0.5,
        Math.abs(Math.min(0, currentMove)) * 1.15
      );

  const maxMove = hasTargets
    ? lastTargetMove
    : Math.max(Math.abs(minMove), Math.abs(Math.max(0, currentMove)) * 1.15);

  const entryPercent = hasDownsideStop && hasTargets
    ? 28
    : !hasDownsideStop && hasTargets
      ? 16
      : 62;

  const nodes: TrackNode[] = [];
  if (hasDownsideStop) {
    nodes.push({
      label: 'SL',
      price: stopLoss,
      tipo: 'stop',
      xPercent: 0,
      reached: currentMove <= (stopMove as number),
    });
  }

  nodes.push({
    label: 'E',
    price: compra,
    tipo: 'entrada',
    xPercent: entryPercent,
    reached: true,
  });

  // Compute readable xPercent positions for targets while keeping proportional spacing
  const targetTrackSpan = 100 - entryPercent;
  const targetPositions: number[] = [];
  if (hasTargets) {
    const minGap = Math.min(11, targetTrackSpan / (validTargets.length + 0.5));
    validTargets.forEach((t, idx) => {
      const rawX = entryPercent + (t.move / maxMove) * targetTrackSpan;
      const minAllowed = idx === 0 ? entryPercent + minGap : targetPositions[idx - 1] + minGap;
      const maxAllowed = 100 - (validTargets.length - 1 - idx) * minGap;
      const clampedX = idx === validTargets.length - 1 ? 100 : clamp(rawX, minAllowed, maxAllowed);
      targetPositions.push(clampedX);
    });

    validTargets.forEach((t, idx) => {
      nodes.push({
        label: t.label,
        price: t.price,
        tipo: 'alvo',
        xPercent: targetPositions[idx],
        reached: currentMove >= t.move,
      });
    });
  }

  if (hasTrailingStop && stopMove !== null && maxMove > 0) {
    const slX = clamp(entryPercent + (stopMove / maxMove) * targetTrackSpan, entryPercent + 2, 98);
    nodes.push({
      label: 'SL+',
      price: stopLoss,
      tipo: 'stop',
      xPercent: slX,
      reached: currentMove >= stopMove,
    });
  }

  // Build ordered key points (move -> xPercent) for continuous piecewise-linear interpolation
  const keyPoints: Array<{ move: number; x: number }> = [];
  if (hasDownsideStop) {
    keyPoints.push({ move: minMove, x: 0 });
  } else {
    keyPoints.push({ move: minMove, x: 0 });
  }
  keyPoints.push({ move: 0, x: entryPercent });

  if (hasTargets) {
    validTargets.forEach((t, idx) => {
      keyPoints.push({ move: t.move, x: targetPositions[idx] });
    });
  } else {
    keyPoints.push({ move: maxMove, x: 100 });
  }

  let markerPercent = entryPercent;
  if (currentMove <= keyPoints[0].move) {
    markerPercent = 0;
  } else if (currentMove >= keyPoints[keyPoints.length - 1].move) {
    markerPercent = 100;
  } else {
    for (let i = 0; i < keyPoints.length - 1; i++) {
      const a = keyPoints[i];
      const b = keyPoints[i + 1];
      if (currentMove >= a.move && currentMove <= b.move) {
        const span = b.move - a.move;
        const ratio = span > 0 ? (currentMove - a.move) / span : 0;
        markerPercent = a.x + ratio * (b.x - a.x);
        break;
      }
    }
  }
  markerPercent = clamp(markerPercent, 0, 100);

  // Determine tone
  let tone: TradeTrackResult['tone'] = 'entry';
  if (!isOpen) {
    if (statusUpper === 'WIN') tone = 'profit';
    else if (statusUpper === 'LOSS') tone = 'stop';
    else tone = 'neutral';
  } else if (Math.abs(priceChangePct) < 0.05) {
    tone = 'entry';
  } else if (currentMove > 0) {
    tone = 'profit';
  } else {
    tone = 'stop';
  }

  // Honest factual status summary
  let statusLabel = '';
  if (!isOpen) {
    if (statusUpper === 'WIN') {
      const reachedTargets = validTargets.filter((t) => currentMove >= t.move);
      const lastHit = reachedTargets[reachedTargets.length - 1];
      statusLabel = lastHit
        ? `Win · ${lastHit.label} (${formatPctSigned(priceChangePct)})`
        : `Win (${formatPctSigned(priceChangePct)})`;
    } else if (statusUpper === 'LOSS') {
      statusLabel =
        hasDownsideStop && currentMove <= (stopMove as number)
          ? `Stop atingido (${formatPctSigned(priceChangePct)})`
          : `Loss (${formatPctSigned(priceChangePct)})`;
    } else {
      statusLabel = `Fechado (${formatPctSigned(priceChangePct)})`;
    }
  } else if (Math.abs(priceChangePct) < 0.05) {
    statusLabel = 'Na entrada (0.0%)';
  } else if (currentMove < 0) {
    if (hasDownsideStop && stopMove !== null) {
      const pctToStop = clamp(Math.round((Math.abs(currentMove) / Math.abs(stopMove)) * 100), 0, 999);
      statusLabel =
        pctToStop >= 100
          ? `Stop atingido (${formatPctSigned(priceChangePct)})`
          : `${pctToStop}% até SL (${formatPctSigned(priceChangePct)})`;
    } else {
      statusLabel = `Abaixo da entrada (${formatPctSigned(priceChangePct)})`;
    }
  } else if (hasTargets) {
    let hitCount = 0;
    for (const t of validTargets) {
      if (currentMove >= t.move) hitCount++;
    }
    if (hitCount >= validTargets.length) {
      statusLabel = `Alvo ${validTargets[validTargets.length - 1].label} atingido (${formatPctSigned(priceChangePct)})`;
    } else {
      const nextTarget = validTargets[hitCount];
      const prevMove = hitCount === 0 ? 0 : validTargets[hitCount - 1].move;
      const segSpan = nextTarget.move - prevMove;
      const pctToNext = segSpan > 0 ? clamp(Math.round(((currentMove - prevMove) / segSpan) * 100), 0, 99) : 0;
      const hitPrefix = hitCount > 0 ? `${validTargets[hitCount - 1].label} ✓ · ` : '';
      statusLabel = `${hitPrefix}${pctToNext}% até ${nextTarget.label} (${formatPctSigned(priceChangePct)})`;
    }
  } else {
    statusLabel = `Em lucro (${formatPctSigned(priceChangePct)})`;
  }

  return {
    nodes,
    entryPercent,
    markerPercent,
    tone,
    statusLabel,
    priceChangePct,
    hasStop,
    hasTargets,
  };
}
