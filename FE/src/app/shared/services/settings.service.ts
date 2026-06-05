import { computed, Injectable, signal } from '@angular/core';

export interface AppSettings {
  language: 'es' | 'en';
  musicEnabled: boolean;
  musicVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
}

const STORAGE_KEY = 'codemon_settings';

const DEFAULTS: AppSettings = {
  language: 'es',
  musicEnabled: true,
  musicVolume: 70,
  sfxEnabled: true,
  sfxVolume: 50,
};

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return { ...DEFAULTS, ...parsed };
    }
  } catch {
    /* ignore corrupt storage */
  }
  return { ...DEFAULTS };
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly _settings = signal<AppSettings>(loadSettings());

  readonly settings = this._settings.asReadonly();
  readonly language = computed(() => this._settings().language);
  readonly musicEnabled = computed(() => this._settings().musicEnabled);
  readonly musicVolume = computed(() => this._settings().musicVolume);
  readonly sfxEnabled = computed(() => this._settings().sfxEnabled);
  readonly sfxVolume = computed(() => this._settings().sfxVolume);

  patch(partial: Partial<AppSettings>): void {
    this._settings.update((current) => {
      const next = { ...current, ...partial };
      if (next.language !== 'es' && next.language !== 'en') {
        next.language = DEFAULTS.language;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }

  setLanguage(value: 'es' | 'en'): void {
    this.patch({ language: value });
  }

  setMusicEnabled(value: boolean): void {
    this.patch({ musicEnabled: value });
  }

  setMusicVolume(value: number): void {
    this.patch({ musicVolume: Math.max(0, Math.min(100, value)) });
  }

  setSfxEnabled(value: boolean): void {
    this.patch({ sfxEnabled: value });
  }

  setSfxVolume(value: number): void {
    this.patch({ sfxVolume: Math.max(0, Math.min(100, value)) });
  }
}
