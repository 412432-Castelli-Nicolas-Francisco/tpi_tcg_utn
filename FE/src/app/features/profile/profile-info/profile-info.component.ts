import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-profile-info',
  templateUrl: './profile-info.component.html',
  styleUrl: './profile-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileInfoComponent {}
