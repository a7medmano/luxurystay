import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { SearchBar } from './search-bar';
import { addDays, fromIso, toIso } from './dates';

describe('SearchBar', () => {
  function make() {
    TestBed.configureTestingModule({ providers: [provideRouter([]), providePrimeNG()] });
    const f = TestBed.createComponent(SearchBar); f.detectChanges();
    return { f, c: f.componentInstance, router: TestBed.inject(Router) };
  }

  it('seeds check-in two weeks out and check-out three nights later', () => {
    const { c } = make();
    expect(c.ciDate).not.toBeNull();
    expect((c.coDate!.getTime() - c.ciDate!.getTime()) / 86400000).toBe(3);
  });
  it('pushes check-out to the next day when check-in moves past it', () => {
    const { c } = make();
    c.ciDate = fromIso(addDays(toIso(c.coDate!), 5));
    c.onCheckIn();
    expect(toIso(c.coDate!)).toBe(addDays(toIso(c.ciDate!), 1));
  });
  it('asks for a city before searching', () => {
    const { c, router } = make(); const nav = vi.spyOn(router, 'navigate');
    c.city = '  '; c.go();
    expect(c.error).toMatch(/city/i); expect(nav).not.toHaveBeenCalled();
  });
  it('rejects a stay that starts in the past', () => {
    const { c, router } = make(); const nav = vi.spyOn(router, 'navigate');
    c.city = 'Paris'; c.ciDate = fromIso('2020-01-01'); c.coDate = fromIso('2020-01-03'); c.go();
    expect(c.error).toMatch(/past/i); expect(nav).not.toHaveBeenCalled();
  });
  it('navigates with ISO dates for a valid search', () => {
    const { c, router } = make(); const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    c.city = ' Paris '; c.go();
    const arg = nav.mock.calls[0][1] as any;
    expect(nav.mock.calls[0][0]).toEqual(['/hotels']);
    expect(arg.queryParams.city).toBe('Paris');
    expect(arg.queryParams.in).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
