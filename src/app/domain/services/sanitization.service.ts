import { Injectable, SecurityContext } from '@angular/core';
import { DomSanitizer, SafeHtml, SafeUrl, SafeResourceUrl } from '@angular/platform-browser';
import { EMAIL_PATTERN } from '../entities/user.model';

/** Control characters except tab, line feed and carriage return; none of them is visible. */
const CONTROL_CHARACTERS = /(?![\t\n\r])\p{Cc}/gu;

/**
 * Sanitization Service
 * Provides input sanitization and XSS protection for user-generated content
 *
 * Features:
 * - HTML sanitization (removes dangerous scripts, iframes, etc.)
 * - URL sanitization (prevents javascript: and data: URLs)
 * - Text cleaning (removes control characters; text is stored as typed and escaped on display)
 * - Email validation and sanitization
 * - SQL injection prevention helpers
 *
 * @see https://angular.io/api/platform-browser/DomSanitizer
 * @see https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
 */
@Injectable({
  providedIn: 'root'
})
export class SanitizationService {
  constructor(private readonly sanitizer: DomSanitizer) {}

  /**
   * Sanitize HTML content
   * Removes dangerous elements and attributes while preserving safe formatting
   *
   * @example
   * sanitizeHtml('<script>alert("XSS")</script><p>Safe text</p>')
   * // Returns: '<p>Safe text</p>'
   */
  sanitizeHtml(html: string): string {
    const sanitized = this.sanitizer.sanitize(SecurityContext.HTML, html);
    return sanitized || '';
  }

  /**
   * Sanitize HTML and return SafeHtml for binding
   * Use with [innerHTML] binding
   *
   * @example
   * <div [innerHTML]="sanitizationService.sanitizeHtmlSafe(userContent)"></div>
   */
  sanitizeHtmlSafe(html: string): SafeHtml {
    return this.sanitizer.sanitize(SecurityContext.HTML, html) || '';
  }

  /**
   * Sanitize URL
   * Prevents javascript: and data: URLs that could execute code
   *
   * @example
   * sanitizeUrl('javascript:alert("XSS")')
   * // Returns: 'unsafe:javascript:alert("XSS")'
   */
  sanitizeUrl(url: string): string {
    const sanitized = this.sanitizer.sanitize(SecurityContext.URL, url);
    return sanitized || '';
  }

  /**
   * Sanitize URL and return SafeUrl for binding
   */
  sanitizeUrlSafe(url: string): SafeUrl {
    return this.sanitizer.sanitize(SecurityContext.URL, url) || '';
  }

  /**
   * Sanitize resource URL (for iframes, etc.)
   */
  sanitizeResourceUrl(url: string): SafeResourceUrl {
    return this.sanitizer.sanitize(SecurityContext.RESOURCE_URL, url) || '';
  }

  /**
   * Clean plain text before it is stored or sent
   * Removes invisible control characters and outer whitespace; every printable character,
   * including & < > ' ", is kept as typed. Escaping belongs to the output: Angular escapes
   * {{ interpolation }} and property bindings, so escaping here would change the stored value.
   *
   * @example
   * sanitizeText("  O'Brien ")
   * // Returns: "O'Brien"
   */
  sanitizeText(text: string): string {
    if (!text) return '';

    return text.replaceAll(CONTROL_CHARACTERS, '').trim();
  }

  /**
   * Clean user input for forms
   * Without options this is {@link sanitizeText}.
   *
   * `allowedChars` and `maxLength` drop what does not fit without telling the user. Do not use
   * them for names or other text people care about: validate and show an error instead.
   *
   * @param input - User input string
   * @param options - Sanitization options
   */
  sanitizeInput(
    input: string,
    options: {
      allowHtml?: boolean;
      maxLength?: number;
      allowedChars?: RegExp;
    } = {}
  ): string {
    if (!input) return '';

    let sanitized = input;

    // Plain text is kept as typed; only markup that will be rendered needs the HTML sanitizer
    if (!options.allowHtml) { // NOSONAR
      sanitized = this.sanitizeText(sanitized);
    } else {
      sanitized = this.sanitizeHtml(sanitized);
    }

    // Apply character filter if provided
    if (options.allowedChars) {
      sanitized = sanitized.replaceAll(new RegExp(`[^${options.allowedChars.source}]`, 'g'), '');
    }

    // Trim to max length
    if (options.maxLength && sanitized.length > options.maxLength) {
      sanitized = sanitized.substring(0, options.maxLength);
    }

    return sanitized.trim();
  }

  /**
   * Sanitize email address
   * Validates and sanitizes email input
   *
   * @example
   * sanitizeEmail(' User@Example.com ')
   * // Returns: 'user@example.com'
   * sanitizeEmail('user@example.com<script>alert(1)</script>')
   * // Returns: ''
   */
  sanitizeEmail(email: string): string {
    if (!email) return '';

    const sanitized = this.sanitizeText(email);
    if (EMAIL_PATTERN.test(sanitized)) {
      return sanitized.toLowerCase();
    }

    // If doesn't match email pattern, return empty (invalid)
    return '';
  }

  /**
   * Sanitize filename
   * Removes path separators and leading dots
   *
   * @example
   * sanitizeFilename('../../../etc/passwd')
   * // Returns: 'etcpasswd'
   */
  sanitizeFilename(filename: string): string {
    if (!filename) return '';

    // Remove path separators
    let sanitized = filename.replaceAll(/[/\\]/g, '');

    // Remove leading dots (hidden files)
    sanitized = sanitized.replace(/^\.+/, '');

    return sanitized.trim();
  }

  /**
   * Sanitize SQL input (basic protection)
   * WARNING: Use parameterized queries on the backend for real SQL injection protection
   * This is just a frontend helper for additional validation
   *
   * @example
   * sanitizeSqlInput("'; DROP TABLE users; --")
   * // Returns: " DROP TABLE users "
   */
  sanitizeSqlInput(input: string): string {
    if (!input) return '';

    // Remove common SQL injection patterns
    let sanitized = input
      .replaceAll("'", '')  // Remove single quotes
      .replaceAll('"', '')  // Remove double quotes
      .replaceAll(';', '')  // Remove semicolons
      .replaceAll('--', '') // Remove SQL comments
      .replaceAll('/*', '') // Remove block comment start
      .replaceAll('*/', ''); // Remove block comment end

    return sanitized.trim();
  }

  /**
   * Clean a user object before it is saved
   * Names are kept as typed (see {@link sanitizeText}); UserValidator decides if they are valid
   * NOTE: Only sanitizes provided fields, does not modify structure
   */
  sanitizeUserInput(user: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    avatar?: string;
  }): {
    id?: string;
    firstName: string;
    lastName: string;
    email: string;
    avatar?: string;
  } {
    return {
      // Preserve ID (never sanitize IDs as they're system-generated)
      ...(user.id && { id: user.id }),
      firstName: this.sanitizeText(user.firstName || ''),
      lastName: this.sanitizeText(user.lastName || ''),
      email: this.sanitizeEmail(user.email || ''),
      avatar: user.avatar ? this.sanitizeUrl(user.avatar) : undefined
    };
  }

  /**
   * Check if string contains potential XSS
   * Returns true if suspicious patterns detected
   */
  containsXss(input: string): boolean {
    if (!input) return false;

    const xssPatterns = [
      /<script[^>]*>.*?<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi, // Event handlers like onclick=
      /<iframe/gi,
      /eval\(/gi,
      /expression\(/gi,
      /vbscript:/gi,
      /data:text\/html/gi
    ];

    return xssPatterns.some(pattern => pattern.test(input));
  }

  /**
   * Validate input doesn't contain XSS
   * Throws error if XSS detected
   */
  validateNoXss(input: string, fieldName: string = 'Input'): void {
    if (this.containsXss(input)) {
      throw new Error(`${fieldName} contains potentially malicious content`);
    }
  }
}
