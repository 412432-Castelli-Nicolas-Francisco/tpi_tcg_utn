import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SettingsModalService {
  readonly isOpen = signal(false);

  show(): void {
    this.isOpen.set(true);
  }

  hide(): void {
    this.isOpen.set(false);
  }
}
