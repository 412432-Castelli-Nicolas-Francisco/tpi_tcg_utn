import { TestBed } from '@angular/core/testing';
import { SettingsModalService } from './settings-modal.service';

describe('SettingsModalService', () => {
  let service: SettingsModalService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SettingsModalService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('isOpen starts as false', () => {
    expect(service.isOpen()).toBe(false);
  });

  it('show() sets isOpen to true', () => {
    service.show();
    expect(service.isOpen()).toBe(true);
  });

  it('hide() sets isOpen to false', () => {
    service.show();
    service.hide();
    expect(service.isOpen()).toBe(false);
  });
});
