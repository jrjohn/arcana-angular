import { Injectable, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { AuthService } from '../../../domain/services/auth.service';

/**
 * User menu action interface
 */
export interface UserMenuAction {
  icon: string;
  label: string;
  action: string;
  divider?: boolean;
}

/**
 * Header ViewModel
 * Owns the user menu: what it offers and what choosing an entry does
 * Follows Input/Output/Effect pattern
 */
@Injectable()
export class HeaderViewModel {
  private readonly authService = inject(AuthService);

  private readonly userMenuActionsSignal = signal<UserMenuAction[]>([
    { icon: 'bi-person', label: 'My Profile', action: 'profile' },
    { icon: 'bi-gear', label: 'Settings', action: 'settings' },
    { icon: 'bi-bell', label: 'Notifications', action: 'notifications' },
    { icon: 'bi-question-circle', label: 'Help', action: 'help' },
    { icon: 'bi-box-arrow-right', label: 'Logout', action: 'logout', divider: true },
  ]);

  // Input - User actions
  readonly input = {
    /** Choose an entry of the user menu */
    chooseMenuAction: (action: string) => this.chooseMenuAction(action),
  };

  // Output - State for the view
  readonly output = {
    userMenuActions: this.userMenuActionsSignal.asReadonly(),
  };

  // Effect - One-time events for the view
  readonly effect$ = {
    /** Open the page of this menu entry */
    openPage$: new Subject<string>(),
  };

  private chooseMenuAction(action: string): void {
    if (action === 'logout') {
      // Clears the session, also in browser storage, and leaves the page
      this.authService.logout();
    } else {
      this.effect$.openPage$.next(action);
    }
  }
}
