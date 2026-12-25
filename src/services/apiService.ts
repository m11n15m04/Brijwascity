import type { SaveGamePayload } from './saveService';

/**
 * Modular API client prepared for future Python FastAPI + PostgreSQL + JWT backend integration.
 * Local single-player mode operates fully offline via IndexedDB.
 */
export interface BackendSessionConfig {
  baseUrl: string;
  accessToken: string | null;
}

const DEFAULT_API_CONFIG: BackendSessionConfig = {
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? '',
  accessToken: null,
};

export class DesiFrontierApiClient {
  private config: BackendSessionConfig;

  constructor(config: BackendSessionConfig = DEFAULT_API_CONFIG) {
    this.config = config;
  }

  public isBackendConfigured(): boolean {
    return Boolean(this.config.baseUrl && this.config.accessToken);
  }

  public setAuthToken(token: string | null): void {
    this.config.accessToken = token;
  }

  public async syncSaveToCloud(save: SaveGamePayload): Promise<{ synced: boolean }> {
    if (!this.isBackendConfigured()) {
      return { synced: false };
    }
    const res = await fetch(`${this.config.baseUrl}/api/v1/saves/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.accessToken}`,
      },
      body: JSON.stringify(save),
    });
    if (!res.ok) {
      throw new Error(`Cloud save sync failed with status ${res.status}`);
    }
    return { synced: true };
  }
}

export const apiService = new DesiFrontierApiClient();
