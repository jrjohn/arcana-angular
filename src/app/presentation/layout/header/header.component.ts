import { Component, Output, EventEmitter, inject, computed, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { I18nService, type Language as I18nLanguage } from '../../../domain/services/i18n.service';
import { NavGraphService } from '../../../domain/services/nav-graph.service';
import { HeaderViewModel } from './header.view-model';

/**
 * Language option interface
 */
interface Language {
  code: string;
  name: string;
  flag: string;
}

/**
 * Header Component
 * Top navigation bar with branding, search, language selector, and user menu
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, NgbDropdownModule],
  providers: [HeaderViewModel],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  @Output() sidebarToggle = new EventEmitter<void>();
  @Output() rightPanelToggle = new EventEmitter<void>();

  private readonly navGraph = inject(NavGraphService);
  private readonly i18nService = inject(I18nService);
  private readonly viewModel = inject(HeaderViewModel);

  // Get current language from I18nService
  currentLanguage = computed(() => {
    const config = this.i18nService.currentLanguageConfig();
    return {
      code: config.code,
      name: config.nativeName,
      flag: config.flag,
    };
  });

  // Get languages from I18nService
  languages: Language[] = this.i18nService.languages.map(lang => ({
    code: lang.code,
    name: lang.nativeName,
    flag: lang.flag,
  }));

  readonly userMenuActions = this.viewModel.output.userMenuActions();

  // Mock user data
  currentUser = {
    name: 'John Doe',
    email: 'john.doe@example.com',
    avatar: 'https://i.pravatar.cc/150?img=12',
    role: 'Administrator',
  };

  constructor() {
    this.viewModel.effect$.openPage$.pipe(takeUntilDestroyed()).subscribe(action => this.openPage(action));
  }

  onSidebarToggle(): void {
    this.sidebarToggle.emit();
  }

  onRightPanelToggle(): void {
    this.rightPanelToggle.emit();
  }

  changeLanguage(language: Language): void {
    // Update the I18nService with the new language
    this.i18nService.setLanguage(language.code as I18nLanguage);
  }

  onUserMenuAction(action: string): void {
    this.viewModel.input.chooseMenuAction(action);
  }

  private openPage(action: string): void {
    switch (action) {
      case 'profile':
        this.navGraph.toProfile();
        break;
      case 'settings':
        this.navGraph.toSettings();
        break;
      case 'notifications':
        this.navGraph.toNotifications();
        break;
      case 'help':
        this.navGraph.toHelp();
        break;
    }
  }
}
