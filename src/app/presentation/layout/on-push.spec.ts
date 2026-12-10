import { HeaderComponent } from './header/header.component';
import { MainLayoutComponent } from './main-layout/main-layout.component';
import { SidebarComponent } from './sidebar/sidebar.component';

/**
 * README claim "OnPush Change Detection": the layout shell (header, sidebar,
 * main layout) is compiled with ChangeDetectionStrategy.OnPush.
 */
describe('layout components use OnPush change detection', () => {
  const cases: [string, unknown][] = [
    ['HeaderComponent', HeaderComponent],
    ['SidebarComponent', SidebarComponent],
    ['MainLayoutComponent', MainLayoutComponent],
  ];
  for (const [name, type] of cases) {
    it(`${name} is OnPush`, () => {
      // ɵcmp is the compiled component definition; onPush mirrors changeDetection.
      const def = (type as { ɵcmp: { onPush: boolean } }).ɵcmp;
      expect(def.onPush).withContext(name).toBeTrue();
    });
  }
});
