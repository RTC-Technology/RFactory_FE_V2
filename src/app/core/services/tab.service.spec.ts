import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, RouteReuseStrategy } from '@angular/router';
import { Subject } from 'rxjs';
import { MenuItem } from '../../domain/models/menu-item.model';
import { MenuService } from './menu.service';
import { TabService } from './tab.service';

describe('TabService', () => {
  let routerEvents$: Subject<NavigationEnd>;
  let routerMock: any;
  let menuItemsSig = signal<MenuItem[]>([]);

  function setup(initialUrl = '/dashboard') {
    routerEvents$ = new Subject<NavigationEnd>();
    menuItemsSig = signal<MenuItem[]>([
      { id: '1', label: 'Trang chủ', route: '/', icon: 'dashboard' },
    ]);

    routerMock = {
      url: initialUrl,
      events: routerEvents$.asObservable(),
      routerState: { snapshot: { root: { firstChild: { routeConfig: { path: '' } } } } },
      navigate: jasmine.createSpy('navigate').and.callFake((commands: string[]) => {
        const nextUrl = commands[0] === '/' ? '/dashboard' : commands[0];
        routerEvents$.next(new NavigationEnd(1, commands[0], nextUrl));
        return Promise.resolve(true);
      }),
    };

    const menuMock = {
      findByRoute: (route: string) => {
        const norm = (r?: string) => (r === '/' ? '/dashboard' : r);
        return menuItemsSig().find(m => norm(m.route) === norm(route));
      },
    };

    TestBed.configureTestingModule({
      providers: [
        TabService,
        { provide: Router, useValue: routerMock },
        { provide: MenuService, useValue: menuMock },
        { provide: RouteReuseStrategy, useValue: { clearRoute: () => {}, clearAll: () => {} } },
      ],
    });

    return TestBed.inject(TabService);
  }

  it('prunes duplicate Dashboard tab when opening Trang chủ (route "/")', () => {
    const service = setup('/dashboard');
    service.applyMenuLabels();

    expect(service.tabs.length).toBe(1);
    expect(service.tabs[0].route).toBe('/dashboard');
    expect(service.tabs[0].title).toBe('Trang chủ');

    // Clicking "Trang chủ" (url "/") focuses existing tab without creating a second tab
    service.openTab({ id: '1', title: 'Trang chủ', route: '/', icon: 'dashboard' });
    expect(service.tabs.length).toBe(1);
    expect(service.tabs[0].title).toBe('Trang chủ');
  });

  it('normalizes "/" to "/dashboard" when opened from empty strip so redirect does not open a second tab', () => {
    const service = setup('/dashboard');
    service.reset();
    expect(service.tabs.length).toBe(0);

    service.openTab({ id: '1', title: 'Trang chủ', route: '/', icon: 'dashboard' });
    expect(service.tabs.length).toBe(1);
    expect(service.tabs[0].route).toBe('/dashboard');
    expect(service.tabs[0].title).toBe('Trang chủ');
  });
});
