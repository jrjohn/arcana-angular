import { Injectable, effect } from '@angular/core';
import { NetworkStatusService } from '../../domain/services/network-status.service';
import { IndexedDbService, PendingOperation } from '../storage/indexed-db.service';
import { ApiService } from '../api/api.service';
import { ErrorCategory, isAppError } from '../../domain/entities/app-error.model';
import {
  UserApiResponse,
  mapUserFromApi,
  mapUserToApi,
} from '../../domain/entities/user.model';

/** The server, or the way to it, is not available at the moment */
const TEMPORARY_STATUSES = new Set([0, 429, 502, 503, 504]);
const FIRST_PAUSE_MS = 30000;
const MAX_PAUSE_MS = 300000;

/**
 * Offline Sync Service
 * Monitors network status and syncs pending operations when coming online
 *
 * ApiService sends a write once. An operation that fails for a temporary reason stays in the
 * queue, and the queue is tried again after 30 seconds, then after longer pauses. Only other
 * failures count towards the limit after which an operation is given up.
 */
@Injectable({
  providedIn: 'root',
})
export class OfflineSyncService {
  private isSyncing = false;
  private readonly maxRetries = 3;
  private pauseMs = FIRST_PAUSE_MS;
  private nextSync?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly networkStatus: NetworkStatusService,
    private readonly indexedDb: IndexedDbService,
    private readonly apiService: ApiService
  ) {
    this.initializeSyncMonitoring();
  }

  /**
   * Initialize network monitoring and auto-sync when coming online
   */
  private initializeSyncMonitoring(): void {
    effect(() => {
      const isOnline = this.networkStatus.isOnline();

      if (isOnline && !this.isSyncing) {
        console.log('[OfflineSync] Network online - checking pending operations');
        this.syncPendingOperations();
      }
    });
  }

  /**
   * Manually trigger sync of pending operations
   */
  async syncPendingOperations(): Promise<void> {
    if (this.isSyncing) {
      console.log('[OfflineSync] Sync already in progress');
      return;
    }

    if (this.networkStatus.isOffline) {
      console.log('[OfflineSync] Cannot sync - offline');
      return;
    }

    this.isSyncing = true;
    clearTimeout(this.nextSync);
    console.log('[OfflineSync] Starting sync...');

    try {
      const pendingOps = await this.indexedDb.getPendingOperations();

      if (pendingOps.length === 0) {
        console.log('[OfflineSync] No pending operations');
        return;
      }

      console.log(`[OfflineSync] Found ${pendingOps.length} pending operations`);

      // Process operations in order
      for (const op of pendingOps) {
        try {
          await this.processPendingOperation(op);
        } catch (error) {
          console.error('[OfflineSync] Failed to process operation:', op, error);

          // The others would fail as well, and have to stay in order
          if (isTemporary(error)) {
            this.syncLater();
            return;
          }

          // Increment retry count
          if (op.id) {
            await this.indexedDb.incrementRetryCount(op.id);
          }

          // Remove if max retries exceeded
          if (op.retryCount >= this.maxRetries && op.id) {
            console.error(
              '[OfflineSync] Max retries exceeded, removing operation:',
              op.id
            );
            await this.indexedDb.deletePendingOperation(op.id);
          }
        }
      }

      this.pauseMs = FIRST_PAUSE_MS;
      console.log('[OfflineSync] Sync completed');
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Try the queue again after a pause that doubles up to five minutes
   */
  private syncLater(): void {
    console.log(`[OfflineSync] Server not available - next sync in ${this.pauseMs / 1000} s`);
    this.nextSync = setTimeout(() => void this.syncPendingOperations(), this.pauseMs);
    this.pauseMs = Math.min(this.pauseMs * 2, MAX_PAUSE_MS);
  }

  /**
   * Process a single pending operation
   */
  private async processPendingOperation(op: PendingOperation): Promise<void> {
    console.log(`[OfflineSync] Processing ${op.type} operation:`, op);

    switch (op.type) {
      case 'create':
        await this.syncCreateOperation(op);
        break;
      case 'update':
        await this.syncUpdateOperation(op);
        break;
      case 'delete':
        await this.syncDeleteOperation(op);
        break;
      default:
        console.error('[OfflineSync] Unknown operation type:', op.type);
    }

    // Remove operation after successful sync
    if (op.id) {
      await this.indexedDb.deletePendingOperation(op.id);
      console.log('[OfflineSync] ✓ Operation synced and removed:', op.id);
    }
  }

  /**
   * Sync create operation
   */
  private async syncCreateOperation(op: PendingOperation): Promise<void> {
    if (op.entityType !== 'user') {
      throw new Error(`Unsupported entity type: ${op.entityType}`);
    }

    const apiData = mapUserToApi(op.data);

    return new Promise((resolve, reject) => {
      this.apiService.post<UserApiResponse>('/users', apiData).subscribe({
        next: response => {
          const user = mapUserFromApi(response);
          this.indexedDb.saveUser(user);
          console.log('[OfflineSync] ✓ User created:', user.id);
          resolve();
        },
        error: err => reject(err),
      });
    });
  }

  /**
   * Sync update operation
   */
  private async syncUpdateOperation(op: PendingOperation): Promise<void> {
    if (op.entityType !== 'user' || !op.entityId) {
      throw new Error(`Invalid update operation: ${op.entityType}`);
    }

    const apiData = mapUserToApi(op.data);

    return new Promise((resolve, reject) => {
      this.apiService
        .put<UserApiResponse>(`/users/${op.entityId}`, apiData)
        .subscribe({
          next: response => {
            const user = mapUserFromApi(response);
            this.indexedDb.saveUser(user);
            console.log('[OfflineSync] ✓ User updated:', user.id);
            resolve();
          },
          error: err => reject(err),
        });
    });
  }

  /**
   * Sync delete operation
   */
  private async syncDeleteOperation(op: PendingOperation): Promise<void> {
    if (op.entityType !== 'user' || !op.entityId) {
      throw new Error(`Invalid delete operation: ${op.entityType}`);
    }

    return new Promise((resolve, reject) => {
      this.apiService.delete<void>(`/users/${op.entityId}`).subscribe({
        next: () => {
          this.indexedDb.deleteUser(op.entityId!);
          console.log('[OfflineSync] ✓ User deleted:', op.entityId);
          resolve();
        },
        error: err => {
          // If 404, user already deleted on server - still remove from IndexedDB
          if (httpStatus(err) === 404) {
            this.indexedDb.deleteUser(op.entityId!);
            console.log(
              '[OfflineSync] ✓ User already deleted (404):',
              op.entityId
            );
            resolve();
          } else {
            reject(err);
          }
        },
      });
    });
  }

  /**
   * Get sync status
   */
  get isSyncInProgress(): boolean {
    return this.isSyncing;
  }

  /**
   * Get pending operations count
   */
  async getPendingOperationsCount(): Promise<number> {
    const ops = await this.indexedDb.getPendingOperations();
    return ops.length;
  }
}

/** HTTP status of an error of ApiService, if there was an answer or a network error */
function httpStatus(error: unknown): unknown {
  return isAppError(error) ? error.context?.['status'] : undefined;
}

/** A network error, a timeout (no status) or a server that is not available */
function isTemporary(error: unknown): boolean {
  const status = httpStatus(error);
  return status === undefined
    ? isAppError(error) && error.category === ErrorCategory.NETWORK
    : TEMPORARY_STATUSES.has(status as number);
}
