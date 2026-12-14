const ALERT_SOUND_STORAGE_KEY = '@kryp-terminal:alert-sound';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function getSavedAlertSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(ALERT_SOUND_STORAGE_KEY) === 'true';
}

export function saveAlertSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ALERT_SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
}

/**
 * Emite um aviso sonoro sintetizado via Web Audio API.
 * - 'stop_loss': dois tons descendentes de alerta (520Hz -> 360Hz)
 * - 'target': dois tons ascendentes de realização (587Hz -> 880Hz)
 */
export function playAlertTone(kind: 'stop_loss' | 'target'): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    const now = ctx.currentTime;
    const freqs = kind === 'stop_loss' ? [520, 360] : [587.33, 880];

    freqs.forEach((freq, idx) => {
      const start = now + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = kind === 'stop_loss' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.19);
    });

    return true;
  } catch {
    return false;
  }
}
