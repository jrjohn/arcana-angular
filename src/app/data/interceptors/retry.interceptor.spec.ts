import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { appConfig } from '../../app.config';
import { ApiService } from '../api/api.service';
import { OfflineSyncService } from '../sync/offline-sync.service';
import { AnalyticsService } from '../../domain/services/analytics.service';
import { AppError, ErrorCategory } from '../../domain/entities/app-error.model';

// With the interceptors of the app, in the order of the app: the error interceptor replaces the
// HttpErrorResponse, so a wrong order would switch the retry off without any other sign.
describe('retrying failed requests', () => {
  let api: ApiService;
  let requests: HttpTestingController;
  let analytics: jasmine.SpyObj<AnalyticsService>;

  beforeEach(() => {
    analytics = jasmine.createSpyObj('AnalyticsService', ['trackError']);
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        provideHttpClientTesting(),
        { provide: OfflineSyncService, useValue: {} },
        { provide: AnalyticsService, useValue: analytics },
      ],
    });
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    api = TestBed.inject(ApiService);
    requests = TestBed.inject(HttpTestingController);
  });

  afterEach(() => requests.verify());

  const fail = (status: number, headers: Record<string, string> = {}): void =>
    requests.expectOne('/api/users').flush(null, { status, statusText: 'Failed', headers });

  /** Expects no request within a minute */
  const expectNoFurtherRequest = (): void => {
    tick(60000);
    requests.expectNone('/api/users');
  };

  describe('writes are sent exactly once', () => {
    const writes: Record<string, () => void> = {
      POST: () => void api.post('/users', {}).subscribe({ error: () => undefined }),
      PUT: () => void api.put('/users', {}).subscribe({ error: () => undefined }),
      DELETE: () => void api.delete('/users').subscribe({ error: () => undefined }),
    };

    for (const [method, send] of Object.entries(writes)) {
      for (const status of [0, 429, 503]) {
        it(`${method} that fails with ${status}`, fakeAsync(() => {
          send();
          fail(status, status === 429 ? { 'Retry-After': '1' } : {});
          expectNoFurtherRequest();
        }));
      }
    }
  });

  for (const status of [0, 502, 503, 504]) {
    it(`a GET recovers after ${status}`, fakeAsync(() => {
      let answer: unknown;
      api.get('/users').subscribe(value => (answer = value));

      fail(status);
      tick(999);
      requests.expectNone('/api/users');
      tick(1);
      requests.expectOne('/api/users').flush({ ok: true });

      expect(answer).toEqual({ ok: true });
      expect(analytics.trackError).not.toHaveBeenCalled();
      expectNoFurtherRequest();
    }));
  }

  it('waits longer each time and gives up after three retries', fakeAsync(() => {
    let error: AppError | undefined;
    api.get('/users').subscribe({ error: (e: AppError) => (error = e) });

    for (const pause of [1000, 2000, 4000]) {
      fail(503);
      tick(pause - 1);
      requests.expectNone('/api/users');
      expect(error).toBeUndefined();
      tick(1);
    }
    fail(503);

    expect(error?.category).toBe(ErrorCategory.NETWORK);
    expect(error?.userMessage).toBe('error.server');
    expect(error?.context?.['status']).toBe(503);
    expect(analytics.trackError).toHaveBeenCalledTimes(1);
    expectNoFurtherRequest();
  }));

  for (const status of [400, 401, 403, 404, 500]) {
    it(`a GET that fails with ${status} is not repeated`, fakeAsync(() => {
      api.get('/users').subscribe({ error: () => undefined });
      fail(status);
      expectNoFurtherRequest();
    }));
  }

  describe('429', () => {
    const unusable: [string, Record<string, string>][] = [
      ['no Retry-After', {}],
      ['an unreadable Retry-After', { 'Retry-After': 'soon' }],
      ['a Retry-After of an hour', { 'Retry-After': '3600' }],
    ];
    for (const [name, headers] of unusable) {
      it(`is not repeated with ${name}`, fakeAsync(() => {
        api.get('/users').subscribe({ error: () => undefined });
        fail(429, headers);
        expectNoFurtherRequest();
      }));
    }

    it('is repeated after the seconds the server asks for', fakeAsync(() => {
      api.get('/users').subscribe();
      fail(429, { 'Retry-After': '5' });
      tick(4999);
      requests.expectNone('/api/users');
      tick(1);
      requests.expectOne('/api/users').flush({});
    }));

    it('is repeated at the date the server asks for', fakeAsync(() => {
      api.get('/users').subscribe();
      fail(429, { 'Retry-After': new Date(Date.now() + 8000).toUTCString() });
      tick(6000);
      requests.expectNone('/api/users');
      tick(2000);
      requests.expectOne('/api/users').flush({});
    }));
  });

  it('stops when the caller is no longer interested', fakeAsync(() => {
    const subscription = api.get('/users').subscribe();
    fail(503);
    subscription.unsubscribe();
    expectNoFurtherRequest();
  }));
});
