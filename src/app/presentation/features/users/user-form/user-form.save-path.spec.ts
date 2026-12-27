import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { UserFormComponent } from './user-form.component';
import { UserListComponent } from '../user-list/user-list.component';
import { UserDetailComponent } from '../user-detail/user-detail.component';
import { NavGraphService } from '../../../../domain/services/nav-graph.service';
import { NetworkStatusService } from '../../../../domain/services/network-status.service';
import { IndexedDbService } from '../../../../data/storage/indexed-db.service';
import { USER_DAO_TOKEN } from '../../../../dao/index';
import { UserDaoImpl } from '../../../../dao/impl/user.dao.impl';
import { USER_REPOSITORY_TOKEN } from '../../../../repository/repository.tokens';
import { UserRepositoryImpl } from '../../../../repository/impl/user.repository.impl';

/**
 * Typed text → form → ViewModel → service → repository → DAO → HTTP body, and back to the
 * pages that show it. Only the network, the browser database and navigation are replaced;
 * the sanitizer and the validator are the real ones.
 */
describe('User form save path', () => {
  let http: HttpTestingController;
  let indexedDb: jasmine.SpyObj<IndexedDbService>;
  let navigateToList: jasmine.Spy;
  let routeId: string | null;
  let offline: boolean;

  beforeEach(() => {
    routeId = null;
    offline = false;
    indexedDb = jasmine.createSpyObj<IndexedDbService>('IndexedDbService', [
      'getUserById',
      'saveUser',
      'addPendingOperation',
    ]);
    indexedDb.getUserById.and.resolveTo(undefined);
    indexedDb.saveUser.and.resolveTo('saved');
    indexedDb.addPendingOperation.and.resolveTo(1);
    navigateToList = jasmine.createSpy('toList');

    TestBed.configureTestingModule({
      imports: [UserFormComponent, UserListComponent, UserDetailComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: USER_DAO_TOKEN, useClass: UserDaoImpl },
        { provide: USER_REPOSITORY_TOKEN, useClass: UserRepositoryImpl },
        { provide: IndexedDbService, useValue: indexedDb },
        {
          provide: NetworkStatusService,
          useValue: {
            get isOnlineNow() {
              return !offline;
            },
            get isOffline() {
              return offline;
            },
          },
        },
        { provide: NavGraphService, useValue: { users: { toList: navigateToList } } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => routeId } } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function openForm(): ComponentFixture<UserFormComponent> {
    const fixture = TestBed.createComponent(UserFormComponent);
    fixture.detectChanges();
    return fixture;
  }

  function field(fixture: ComponentFixture<unknown>, id: string): HTMLInputElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`#${id}`)!;
  }

  /** One input event per character, rendering in between, as a person typing produces. */
  function type(fixture: ComponentFixture<unknown>, id: string, text: string): void {
    const input = field(fixture, id);
    input.value = '';
    for (const character of text) {
      input.value += character;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
  }

  function submit(fixture: ComponentFixture<unknown>): void {
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    )!;
    button.click();
    fixture.detectChanges();
  }

  /** Lets the promise-based browser database fake answer. */
  async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function openEditForm(user: object): Promise<ComponentFixture<UserFormComponent>> {
    routeId = '7';
    const fixture = openForm();
    await settle(fixture);
    http.expectOne('/api/users/7').flush({ data: { id: 7, ...user } });
    fixture.detectChanges();
    return fixture;
  }

  const names: [firstName: string, lastName: string][] = [
    ['Conan', "O'Brien"],
    ['小明', '王'],
    ['José', 'Muñoz'],
    ['Mary Ann', 'Smith-Jones'],
    ['Zoë', 'D’Angelo'],
    ['Александр', 'Иванов'],
    ['민준', '김'],
    ['約翰', '史密斯·李'],
    ['Robert', 'Downey Jr.'],
  ];

  names.forEach(([firstName, lastName]) => {
    it(`sends "${firstName} ${lastName}" to the API as typed`, () => {
      const fixture = openForm();
      type(fixture, 'firstName', firstName);
      type(fixture, 'lastName', lastName);
      type(fixture, 'email', 'person@example.com');

      expect(field(fixture, 'firstName').value).toBe(firstName);
      expect(field(fixture, 'lastName').value).toBe(lastName);
      submit(fixture);

      const request = http.expectOne({ method: 'POST', url: '/api/users' });
      expect(request.request.body.first_name).toBe(firstName);
      expect(request.request.body.last_name).toBe(lastName);
      request.flush({ id: 7, ...request.request.body });

      expect(indexedDb.saveUser).toHaveBeenCalledWith(
        jasmine.objectContaining({ firstName, lastName })
      );
      expect(navigateToList).toHaveBeenCalled();
    });
  });

  it('removes only the spaces around a name', () => {
    const fixture = openForm();
    type(fixture, 'firstName', '  Mary Ann ');
    type(fixture, 'lastName', "O'Brien");
    type(fixture, 'email', 'mary@example.com');
    submit(fixture);

    const request = http.expectOne('/api/users');
    expect(request.request.body.first_name).toBe('Mary Ann');
    request.flush({ id: 7, ...request.request.body });
  });

  ["conor.o'brien@example.com", 'jane@mail.example.co.uk'].forEach(email => {
    it(`accepts the email address ${email} while it is being typed`, () => {
      const fixture = openForm();
      type(fixture, 'firstName', 'Conor');
      type(fixture, 'lastName', 'Smith');
      type(fixture, 'email', email);
      expect(field(fixture, 'email').value).toBe(email);
      submit(fixture);

      const request = http.expectOne('/api/users');
      expect(request.request.body.email).toBe(email);
      request.flush({ id: 7, ...request.request.body });
    });
  });

  it('leaves the names alone when only the email is edited', async () => {
    const fixture = await openEditForm({
      first_name: '小明',
      last_name: "O'Brien",
      email: 'old@example.com',
    });
    type(fixture, 'email', 'new@example.com');
    submit(fixture);

    const request = http.expectOne({ method: 'PUT', url: '/api/users/7' });
    expect(request.request.body).toEqual(
      jasmine.objectContaining({
        first_name: '小明',
        last_name: "O'Brien",
        email: 'new@example.com',
      })
    );
    request.flush(request.request.body);
  });

  it('queues the name as typed while offline', async () => {
    offline = true;
    const fixture = openForm();
    type(fixture, 'firstName', '小明');
    type(fixture, 'lastName', "O'Brien");
    type(fixture, 'email', 'person@example.com');
    submit(fixture);
    await settle(fixture);

    expect(indexedDb.addPendingOperation).toHaveBeenCalledWith(
      jasmine.objectContaining({
        data: jasmine.objectContaining({ firstName: '小明', lastName: "O'Brien" }),
      })
    );
  });

  it('explains why a stored name cannot be saved instead of changing it', async () => {
    const fixture = await openEditForm({
      first_name: 'R2D2',
      last_name: 'Droid',
      email: 'r2@example.com',
    });
    submit(fixture);

    http.expectNone({ method: 'PUT', url: '/api/users/7' });
    expect(field(fixture, 'firstName').value).toBe('R2D2');
    expect(field(fixture, 'firstName').classList).toContain('is-invalid');
  });

  describe('markup in a name', () => {
    const scriptName = '<script>window.nameMarkupRan = true</script>';
    const imageName = '<img src="data:," onerror="window.nameMarkupRan = true">';
    const stored = {
      id: 7,
      first_name: scriptName,
      last_name: imageName,
      email: 'person@example.com',
    };
    const page = window as unknown as { nameMarkupRan?: boolean };

    beforeEach(() => delete page.nameMarkupRan);
    afterEach(() => delete page.nameMarkupRan);

    /** Gives an injected image time to fail to load and run its handler. */
    async function expectShownAsText(element: HTMLElement): Promise<void> {
      await new Promise(resolve => setTimeout(resolve, 100));
      expect(page.nameMarkupRan).toBeUndefined();
      expect(element.querySelector('script')).toBeNull();
      expect(element.querySelector('img[onerror], img[src="data:,"]')).toBeNull();
    }

    it('is refused by the form with a message, not silently removed', () => {
      const fixture = openForm();
      type(fixture, 'firstName', scriptName);
      type(fixture, 'lastName', 'Smith');
      type(fixture, 'email', 'person@example.com');
      submit(fixture);

      http.expectNone('/api/users');
      expect(field(fixture, 'firstName').value).toBe(scriptName);
      expect(field(fixture, 'firstName').classList).toContain('is-invalid');
    });

    it('is shown as text by the user list', async () => {
      const fixture = TestBed.createComponent(UserListComponent);
      document.body.append(fixture.nativeElement);
      fixture.detectChanges();
      http
        .expectOne(request => request.url.startsWith('/api/users?'))
        .flush({ data: [stored], page: 1, per_page: 10, total: 1, total_pages: 1 });
      fixture.detectChanges();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.textContent).toContain(scriptName);
      expect(element.textContent).toContain(imageName);
      await expectShownAsText(element);
    });

    it('is shown as text by the user detail page', async () => {
      routeId = '7';
      const fixture = TestBed.createComponent(UserDetailComponent);
      document.body.append(fixture.nativeElement);
      fixture.detectChanges();
      await settle(fixture);
      http.expectOne('/api/users/7').flush({ data: stored });
      fixture.detectChanges();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.textContent).toContain(scriptName);
      expect(element.textContent).toContain(imageName);
      await expectShownAsText(element);
    });
  });
});
