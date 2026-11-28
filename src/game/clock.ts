import { AppState, type AppStateStatus } from 'react-native';

export type ClockSpeed = 0 | 1 | 2 | 4;

/** 30 segundos reales = 1 día de juego a velocidad x1 */
export const REAL_MS_PER_GAME_DAY = 30_000;

/**
 * Reloj de juego basado en timestamps reales (Date.now) inmune a drift de setInterval.
 * Pausa automáticamente cuando la app pasa a segundo plano (AppState) y reanuda al volver.
 */
export class TimestampGameClock {
  private lastTimestampMs: number = Date.now();
  private accumulatedVirtualMs = 0;
  private speed: ClockSpeed = 1;
  private pausedByBackground = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private appStateSub: { remove: () => void } | null = null;
  private readonly onDaysElapsed: (days: number) => void;

  constructor(onDaysElapsed: (days: number) => void) {
    this.onDaysElapsed = onDaysElapsed;
  }

  start(initialSpeed: ClockSpeed = 1): void {
    this.speed = initialSpeed;
    this.lastTimestampMs = Date.now();

    if (!this.appStateSub) {
      this.appStateSub = AppState.addEventListener('change', this.handleAppStateChange);
    }

    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.poll(), 250);
  }

  setSpeed(nextSpeed: ClockSpeed): void {
    this.poll();
    this.speed = nextSpeed;
    this.lastTimestampMs = Date.now();
  }

  private handleAppStateChange = (status: AppStateStatus): void => {
    if (status !== 'active') {
      this.poll();
      this.pausedByBackground = true;
    } else {
      this.pausedByBackground = false;
      this.lastTimestampMs = Date.now();
    }
  };

  private poll(): void {
    const now = Date.now();
    const deltaRealMs = Math.max(0, now - this.lastTimestampMs);
    this.lastTimestampMs = now;

    if (this.pausedByBackground || this.speed === 0) {
      return;
    }

    this.accumulatedVirtualMs += deltaRealMs * this.speed;
    if (this.accumulatedVirtualMs >= REAL_MS_PER_GAME_DAY) {
      const days = Math.floor(this.accumulatedVirtualMs / REAL_MS_PER_GAME_DAY);
      this.accumulatedVirtualMs %= REAL_MS_PER_GAME_DAY;
      if (days > 0) {
        this.onDaysElapsed(days);
      }
    }
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.appStateSub) {
      this.appStateSub.remove();
      this.appStateSub = null;
    }
  }
}
