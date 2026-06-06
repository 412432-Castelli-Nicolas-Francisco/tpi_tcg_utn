import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, NavigationEnd, ActivatedRoute } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { filter, map, merge } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class TitleService {
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly translate = inject(TranslateService);

  private readonly appName = 'Codemon TCG';

  init(): void {
    const navigationEnd$ = this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd)
    );

    const langChange$ = this.translate.onLangChange;

    merge(navigationEnd$, langChange$)
      .pipe(
        map(() => this.getTitleKey()),
        filter((key): key is string => !!key)
      )
      .subscribe((key) => {
        const translated = this.translate.instant(key);
        this.title.setTitle(`${translated} - ${this.appName}`);
      });
  }

  private getTitleKey(): string | null {
    let route = this.activatedRoute;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.snapshot.data['title'] ?? null;
  }
}
