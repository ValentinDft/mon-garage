import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  it('renders the router outlet the pages mount into', async () => {
    TestBed.configureTestingModule({ imports: [App] });

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('router-outlet')).not.toBeNull();
  });
});
