import { toast } from '@/lib/toast';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { settingsService } from './settings';
import { dataMigrationService } from './data-migration';
import { storageEngine } from './storage-engine';

const DUMMY_CLIENT_ID = '831613994276-o50uug3pghv66h3cshm7j0d2t32jpl9l.apps.googleusercontent.com';
const NATIVE_REDIRECT_URI = 'com.pixel.reimburse:/oauth2redirect';

const KEYS = {
  STATE: 'google_drive_oauth_state',
  VERIFIER: 'google_drive_pkce_verifier',
  REDIRECT: 'google_drive_redirect_uri',
  PENDING_ACTION: 'google_drive_pending_action',
  ACCESS_TOKEN: 'google_drive_access_token',
  REFRESH_TOKEN: 'google_drive_refresh_token',
  EXPIRY: 'google_drive_token_expiry',
  PENDING_RESTORE: 'google_drive_pending_restore_data',
};

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateCodeVerifier(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const rawKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 100_000, hash: 'SHA-256' },
    rawKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptBackupJson(plainJson: string, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plainJson)
  );
  return JSON.stringify(
    {
      __buxmanEncrypted: true,
      v: 1,
      salt: base64UrlEncode(salt),
      iv: base64UrlEncode(iv),
      ciphertext: base64UrlEncode(new Uint8Array(encrypted)),
    },
    null,
    2
  );
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function decryptBackupJson(rawText: string, passphrase?: string): Promise<string> {
  const parsed = JSON.parse(rawText);
  if (!parsed || !parsed.__buxmanEncrypted) {
    return rawText;
  }
  if (!passphrase) {
    throw new Error('This backup is encrypted. Set your Backup Passphrase in Settings to restore it.');
  }
  const salt = base64UrlDecode(parsed.salt);
  const iv = base64UrlDecode(parsed.iv);
  const ciphertext = base64UrlDecode(parsed.ciphertext);
  const key = await deriveAesKey(passphrase, salt);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  return new TextDecoder().decode(decrypted);
}

class GoogleDriveService {
  private refreshPromise: Promise<string | null> | null = null;

  getClientId(): string {
    const settings = settingsService.get();
    return (settings.googleDriveClientId || import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID || '').trim();
  }

  getRedirectUri(): string {
    if (Capacitor.isNativePlatform()) {
      return NATIVE_REDIRECT_URI;
    }
    const origin = window.location.origin;
    return origin.endsWith('/') ? origin : `${origin}/`;
  }

  /**
   * Initiates OAuth 2.0 Authorization Code + PKCE flow (with refresh token support).
   */
  async connect(action?: 'backup' | 'restore') {
    const clientId = this.getClientId();
    if (!clientId || clientId === DUMMY_CLIENT_ID) {
      toast.error('Google Client ID is missing. Configure it in Settings -> Data & Backup.');
      return;
    }

    const redirectUri = this.getRedirectUri();
    const scope = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';
    const state = base64UrlEncode(crypto.getRandomValues(new Uint8Array(16)));
    const verifier = generateCodeVerifier();
    const challenge = await generateCodeChallenge(verifier);

    localStorage.setItem(KEYS.STATE, state);
    localStorage.setItem(KEYS.VERIFIER, verifier);
    localStorage.setItem(KEYS.REDIRECT, redirectUri);

    if (action) {
      localStorage.setItem(KEYS.PENDING_ACTION, action);
    } else {
      localStorage.removeItem(KEYS.PENDING_ACTION);
    }

    const authUrl =
      `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(clientId)}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=code&` +
      `code_challenge=${encodeURIComponent(challenge)}&` +
      `code_challenge_method=S256&` +
      `access_type=offline&` +
      `scope=${encodeURIComponent(scope)}&` +
      `state=${encodeURIComponent(state)}&` +
      `prompt=consent`;

    toast.info('Redirecting to Google Sign-In...');

    if (Capacitor.isNativePlatform()) {
      try {
        await Browser.open({ url: authUrl });
      } catch (err) {
        console.warn('[Google Drive] Browser.open failed, falling back to window.location:', err);
        window.location.href = authUrl;
      }
    } else {
      window.location.href = authUrl;
    }
  }

  /**
   * Handles OAuth2 PKCE ?code=... or legacy #access_token=... redirect callback.
   */
  async handleRedirectCallback(customUrl?: string) {
    let queryStr = window.location.search;
    let hashStr = window.location.hash;

    if (customUrl) {
      try {
        const parsed = new URL(customUrl);
        queryStr = parsed.search;
        hashStr = parsed.hash;
      } catch {
        const qIdx = customUrl.indexOf('?');
        const hIdx = customUrl.indexOf('#');
        if (qIdx !== -1) queryStr = customUrl.substring(qIdx);
        if (hIdx !== -1) hashStr = customUrl.substring(hIdx);
      }
    }

    const searchParams = new URLSearchParams(queryStr.startsWith('?') ? queryStr.slice(1) : queryStr);
    const hashParams = new URLSearchParams(hashStr.startsWith('#') ? hashStr.slice(1) : hashStr);

    const hasCode = searchParams.has('code');
    const hasToken = hashParams.has('access_token');
    const error = searchParams.get('error') || hashParams.get('error');

    if (!hasCode && !hasToken && !error) return;

    if (Capacitor.isNativePlatform()) {
      try {
        await Browser.close();
      } catch {}
    }

    if (error) {
      toast.error('Google Sign-In failed: ' + error);
      this.clearUrlParams();
      localStorage.removeItem(KEYS.PENDING_ACTION);
      return;
    }

    const returnedState = searchParams.get('state') || hashParams.get('state');
    const savedState = localStorage.getItem(KEYS.STATE);
    if (savedState && returnedState !== savedState) {
      toast.error('OAuth security check failed.');
      this.clearUrlParams();
      localStorage.removeItem(KEYS.PENDING_ACTION);
      return;
    }

    if (hasCode) {
      const code = searchParams.get('code')!;
      const verifier = localStorage.getItem(KEYS.VERIFIER);
      const redirectUri = localStorage.getItem(KEYS.REDIRECT) || this.getRedirectUri();
      const clientId = this.getClientId();
      this.clearUrlParams();

      if (!verifier || !clientId) {
        toast.error('Missing PKCE session state. Please sign in again.');
        return;
      }

      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: clientId,
            code,
            code_verifier: verifier,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
          }),
        });

        if (!tokenRes.ok) {
          const errText = await tokenRes.text();
          throw new Error(`Token exchange failed (${tokenRes.status}): ${errText}`);
        }

        const tokenData = await tokenRes.json();
        this.storeTokens(tokenData.access_token, tokenData.expires_in, tokenData.refresh_token);
        localStorage.removeItem(KEYS.STATE);
        localStorage.removeItem(KEYS.VERIFIER);
        await this.fetchUserInfoAndProcessPending();
      } catch (err: any) {
        console.error('[Google Drive] PKCE exchange failed:', err);
        toast.error('Google Sign-In failed during token exchange.');
      }
      return;
    }

    if (hasToken) {
      const accessToken = hashParams.get('access_token')!;
      const expiresIn = hashParams.get('expires_in');
      this.clearUrlParams();
      this.storeTokens(accessToken, Number(expiresIn) || 3600);
      localStorage.removeItem(KEYS.STATE);
      await this.fetchUserInfoAndProcessPending();
    }
  }

  private storeTokens(accessToken: string, expiresInSec?: number, refreshToken?: string) {
    const expiryTime = Date.now() + (Number(expiresInSec) || 3600) * 1000;
    storageEngine.set(KEYS.ACCESS_TOKEN, accessToken);
    storageEngine.set(KEYS.EXPIRY, expiryTime.toString());
    if (refreshToken) {
      storageEngine.set(KEYS.REFRESH_TOKEN, refreshToken);
    }
  }

  private clearUrlParams() {
    window.history.replaceState(null, '', window.location.pathname);
  }

  getAccessToken(): string | null {
    const token = localStorage.getItem(KEYS.ACCESS_TOKEN);
    const expiry = localStorage.getItem(KEYS.EXPIRY);
    if (!token || !expiry) return null;
    if (Date.now() > Number(expiry) - 120_000) {
      return null;
    }
    return token;
  }

  hasRefreshToken(): boolean {
    return !!localStorage.getItem(KEYS.REFRESH_TOKEN);
  }

  /**
   * Returns an active access token, silently refreshing via refresh_token if expired.
   */
  async getValidAccessToken(): Promise<string | null> {
    const existing = this.getAccessToken();
    if (existing) return existing;

    const refreshToken = localStorage.getItem(KEYS.REFRESH_TOKEN);
    const clientId = this.getClientId();
    if (!refreshToken || !clientId) {
      return null;
    }

    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const res = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: clientId,
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
          }),
        });
        if (!res.ok) {
          if (res.status === 400 || res.status === 401) {
            this.clearSession();
          }
          return null;
        }
        const data = await res.json();
        this.storeTokens(data.access_token, data.expires_in, data.refresh_token);
        return data.access_token as string;
      } catch (err) {
        console.error('[Google Drive] Silent refresh failed:', err);
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  async fetchUserInfoAndProcessPending() {
    const token = await this.getValidAccessToken();
    if (!token) return;

    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to get user profile');
      const data = await response.json();
      const email = data.email || 'Connected Account';

      const settings = settingsService.get();
      settingsService.save({
        ...settings,
        googleDriveBackupEnabled: true,
        googleDriveLinkedEmail: email,
      });
      toast.success(`Connected to Google Drive as ${email}`);
      window.dispatchEvent(new CustomEvent('google-drive-status-updated'));

      const pendingAction = localStorage.getItem(KEYS.PENDING_ACTION);
      localStorage.removeItem(KEYS.PENDING_ACTION);

      if (pendingAction === 'backup') {
        setTimeout(() => this.backup(), 500);
      } else if (pendingAction === 'restore') {
        setTimeout(() => this.restore(), 500);
      }
    } catch (err) {
      console.error('[Google Drive] Error fetching profile info:', err);
      toast.error('Failed to sync Google Drive user details.');
    }
  }

  async getOrCreateFolder(token: string): Promise<string | null> {
    try {
      const query = encodeURIComponent(
        "mimeType='application/vnd.google-apps.folder' and name='Buxman_Backups' and trashed=false"
      );
      const response = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive&fields=files(id)`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!response.ok) throw new Error('Folder search failed');
      const data = await response.json();
      if (data.files && data.files.length > 0) {
        return data.files[0].id;
      }

      const createResponse = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Buxman_Backups',
          mimeType: 'application/vnd.google-apps.folder',
          description: 'Folder for storing Buxman Smart Expense Hub backups',
        }),
      });

      if (!createResponse.ok) throw new Error('Folder creation failed');
      const createdFolder = await createResponse.json();
      return createdFolder.id;
    } catch (err) {
      console.error('[Google Drive] Error getting/creating folder:', err);
      return null;
    }
  }

  async listBackups(): Promise<any[] | null> {
    const token = await this.getValidAccessToken();
    if (!token) return null;

    try {
      const folderId = await this.getOrCreateFolder(token);
      if (!folderId) throw new Error('Could not resolve backups folder ID');

      const query = encodeURIComponent(
        `'${folderId}' in parents and mimeType='application/json' and name contains 'buxman_backup_' and trashed=false`
      );
      const response = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=createdTime+desc&fields=files(id,name,modifiedTime,size)&pageSize=50`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!response.ok) throw new Error('Failed to query files');
      const data = await response.json();
      return data.files || [];
    } catch (err: any) {
      console.error('[Google Drive] Failed to list backups:', err);
      toast.error('Failed to list backups: ' + (err.message || err));
      return null;
    }
  }

  async backup(options?: { silent?: boolean }): Promise<boolean> {
    const silent = !!options?.silent;
    const token = await this.getValidAccessToken();
    if (!token) {
      if (!silent) {
        this.connect('backup');
      }
      return false;
    }

    try {
      if (!silent) toast.info('Syncing backup to Google Drive...');

      const folderId = await this.getOrCreateFolder(token);
      if (!folderId) throw new Error('Failed to create or locate "Buxman_Backups" folder.');

      const dateStr = new Date().toISOString().replace(/T/, '_').replace(/\..+/, '').replace(/:/g, '-');
      const fileName = `buxman_backup_${dateStr}.json`;

      const data = dataMigrationService.exportAllData();
      let payloadJson = JSON.stringify(data, null, 2);

      const settings = settingsService.get();
      if (settings.googleDriveEncryptionKey?.trim()) {
        payloadJson = await encryptBackupJson(payloadJson, settings.googleDriveEncryptionKey.trim());
      }

      const boundary = 'buxman_multipart_boundary';
      const metadata = {
        name: fileName,
        mimeType: 'application/json',
        parents: [folderId],
        description: 'Buxman Smart Expense Hub backup file',
      };

      const body =
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: application/json\r\n\r\n` +
        `${payloadJson}\r\n` +
        `--${boundary}--`;

      const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Google API returned error: ${response.status} - ${errorText}`);
      }

      settingsService.save({
        ...settings,
        googleDriveLastBackup: new Date().toISOString(),
      });

      if (!silent) toast.success('Backup uploaded to Google Drive successfully!');
      window.dispatchEvent(new CustomEvent('google-drive-status-updated'));
      return true;
    } catch (err: any) {
      console.error('[Google Drive] Upload failed:', err);
      if (!silent) toast.error('Backup upload failed: ' + (err.message || err));
      return false;
    }
  }

  async restore(fileId?: string): Promise<boolean> {
    const token = await this.getValidAccessToken();
    if (!token) {
      this.connect('restore');
      return false;
    }

    if (!fileId) {
      window.dispatchEvent(new CustomEvent('google-drive-open-restore-modal'));
      return true;
    }

    try {
      toast.info('Downloading selected backup from Google Drive...');
      const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Google Drive download failed');

      const rawContent = await response.text();
      if (!rawContent || rawContent.trim() === '') {
        throw new Error('The backup file is empty');
      }

      const settings = settingsService.get();
      const decryptedContent = await decryptBackupJson(rawContent, settings.googleDriveEncryptionKey?.trim());
      JSON.parse(decryptedContent);

      localStorage.setItem(KEYS.PENDING_RESTORE, decryptedContent);
      window.dispatchEvent(new CustomEvent('google-drive-restore-ready'));
      return true;
    } catch (err: any) {
      console.error('[Google Drive] Download failed:', err);
      toast.error('Failed to restore backup: ' + (err.message || err));
      return false;
    }
  }

  signOut() {
    this.clearSession();
    const settings = settingsService.get();
    settingsService.save({
      ...settings,
      googleDriveBackupEnabled: false,
      googleDriveLinkedEmail: '',
      googleDriveLastBackup: '',
    });
    toast.success('Disconnected from Google Drive');
    window.dispatchEvent(new CustomEvent('google-drive-status-updated'));
  }

  clearSession() {
    storageEngine.remove(KEYS.ACCESS_TOKEN);
    storageEngine.remove(KEYS.REFRESH_TOKEN);
    storageEngine.remove(KEYS.EXPIRY);
    localStorage.removeItem(KEYS.STATE);
    localStorage.removeItem(KEYS.VERIFIER);
    localStorage.removeItem(KEYS.REDIRECT);
    localStorage.removeItem(KEYS.PENDING_ACTION);
    localStorage.removeItem(KEYS.PENDING_RESTORE);
  }
}

export const googleDriveService = new GoogleDriveService();
