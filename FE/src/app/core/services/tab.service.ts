import { Injectable, signal } from '@angular/core';

export interface Tab {
  id: string;
  fileName: string;
  route: string;
  queryParams?: Record<string, string>;
  closeable: boolean;
  prominent?: boolean;
}

@Injectable({ providedIn: 'root' })
export class TabService {
  private readonly _tabs = signal<Tab[]>([
    { id: 'home', fileName: 'welcome.md', route: '/launcher/home', closeable: false },
  ]);

  readonly tabs = this._tabs.asReadonly();

  open(tab: Tab): void {
    if (!this._tabs().find(t => t.id === tab.id)) {
      this._tabs.update(tabs => [...tabs, tab]);
    }
  }

  close(id: string): void {
    this._tabs.update(tabs => tabs.filter(t => !t.closeable || t.id !== id));
  }

  isOpen(id: string): boolean {
    return !!this._tabs().find(t => t.id === id);
  }
}
