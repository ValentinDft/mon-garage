import { TestBed } from '@angular/core/testing';

import { createAuthServiceMock } from '../../core/mocks/auth.service.mock';
import { AuthService } from '../../core/services/auth.service';
import { DashboardComponent } from './dashboard.component';

function setup() {
  const auth = createAuthServiceMock('valentin@example.com');

  TestBed.configureTestingModule({
    providers: [{ provide: AuthService, useValue: auth.service }],
  });

  return { fixture: TestBed.createComponent(DashboardComponent) };
}

describe('DashboardComponent', () => {
  it('affiche l’utilisateur connecté', async () => {
    const { fixture } = setup();
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('valentin@example.com');
  });
});
