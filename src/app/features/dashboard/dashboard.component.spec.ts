import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { User } from '@supabase/supabase-js';

import { AuthService } from '../../core/services/auth.service';
import { DashboardComponent } from './dashboard.component';

function setup() {
  const signOut = vi.fn().mockResolvedValue(undefined);
  const user = () => ({ email: 'valentin@example.com' }) as User;

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { signOut, user } as unknown as AuthService },
    ],
  });

  const fixture = TestBed.createComponent(DashboardComponent);
  const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

  return { fixture, signOut, navigateByUrl };
}

describe('DashboardComponent', () => {
  it('affiche l’utilisateur connecté', async () => {
    const { fixture } = setup();
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('valentin@example.com');
  });

  it('déconnecte puis renvoie vers le login', async () => {
    const { fixture, signOut, navigateByUrl } = setup();
    await fixture.whenStable();

    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    await fixture.whenStable();

    expect(signOut).toHaveBeenCalled();
    expect(navigateByUrl).toHaveBeenCalledWith('/login');
  });
});
