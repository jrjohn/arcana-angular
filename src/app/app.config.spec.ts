import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { appConfig } from './app.config';
import { routes } from './app.routes';
import { OfflineSyncService } from './data/sync/offline-sync.service';
import { AnalyticsService } from './domain/services/analytics.service';
import { AuthService } from './domain/services/auth.service';

// The interceptors have tests of their own, which register them by hand. These use the
// configuration main.ts starts the app with, so they fail when an interceptor is not registered.
describe('appConfig', () => {
  let http: HttpClient;
  let requests: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('auth_token', 'stored-token');
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        provideHttpClientTesting(),
        // Started by the app initializers: they open IndexedDB and timers
        { provide: OfflineSyncService, useValue: {} },
        { provide: AnalyticsService, useValue: jasmine.createSpyObj('AnalyticsService', ['trackError']) },
      ],
    });
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    http = TestBed.inject(HttpClient);
    requests = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    requests.verify();
    localStorage.removeItem('auth_token');
  });

  it('sends the token of the signed-in user with API requests', () => {
    http.get('/api/users').subscribe();

    const { request } = requests.expectOne('/api/users');
    expect(request.headers.get('Authorization')).toBe('Bearer stored-token');
  });

  it('signs the user out when the API answers 401', () => {
    http.get('/api/users').subscribe({ error: () => undefined });
    requests.expectOne('/api/users').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(TestBed.inject(AuthService).getToken()).toBeNull();
    http.get('/api/projects').subscribe();
    expect(requests.expectOne('/api/projects').request.headers.has('Authorization')).toBeFalse();
  });

  // The wildcard route hides a wrong address: every unknown one ends at home
  it('sends the signed-out user to a page that exists', () => {
    http.get('/api/users').subscribe({ error: () => undefined });
    requests.expectOne('/api/users').flush(null, { status: 401, statusText: 'Unauthorized' });

    const pages = routes[0].children!.map(route => `/${route.path}`);
    const targets = (TestBed.inject(Router).navigate as jasmine.Spy).calls.allArgs().map(([commands]) => commands[0]);
    expect(targets.length).toBe(1);
    expect(pages).toContain(targets[0]);
  });
});
