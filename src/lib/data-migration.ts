import { Capacitor } from '@capacitor/core';
import { storageEngine } from './storage-engine';

const DATA_VERSION = '1.0';

export interface FullExportData {
  version: string;
  timestamp: string;
  expenses: any[];
  settings: any;
  categories: any[];
  vehicles: any[];
  mileage: any[];
  fuel: any[];
  wallet: any[];
  dining: any[];
  diningRecommendations?: any[];
  contacts: any[];
  trips: any[];
  reports?: any[];
  recurring?: any[];
  templates?: any[];
  accountBalances?: any[];
  meta?: any;
  theme?: string;
  mediaRecommendations?: any[];
  mediaLists?: any[];

  // Gym Module Data
  gymExercises?: any[];
  gymRoutines?: any[];
  gymWorkoutLogs?: any[];
  gymActiveWorkout?: any;
  gymBodyMetrics?: any[];
  gymProgressPhotos?: any[];
  gymUnitPref?: string;
}

const safeParse = (key: string, fallback: any) => {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    console.error(`[Data Migration] Failed to parse key ${key}:`, e);
    return fallback;
  }
};

export const dataMigrationService = {
  /**
   * Exports all application data into a single JSON object
   */
  exportAllData(): FullExportData {
    const data: FullExportData = {
      version: DATA_VERSION,
      timestamp: new Date().toISOString(),
      expenses: safeParse('reimburse_expenses_v2', []),
      settings: safeParse('reimburse_settings_v2', {}),
      categories: safeParse('reimburse_categories_v1', []),
      vehicles: safeParse('reimburse_vehicles_v1', []),
      mileage: safeParse('reimburse_mileage_v1', []),
      fuel: safeParse('reimburse_fuel_v1', []),
      wallet: safeParse('reimburse_wallet_v1', []),
      dining: safeParse('reimburse_food_v1', []),
      diningRecommendations: safeParse('reimburse_food_recommendations_v1', []),
      contacts: safeParse('reimburse_contacts', []),
      trips: safeParse('reimburse_trips', []),
      reports: safeParse('reimburse_reports_v1', []),
      recurring: safeParse('reimburse_recurring_v1', []),
      templates: safeParse('reimburse_templates_v1', []),
      accountBalances: safeParse('reimburse_account_balances_v1', []),
      meta: safeParse('reimburse_meta_v1', null),
      theme: localStorage.getItem('reimburse_theme') || 'dark',
      mediaRecommendations: safeParse('reimburse_media_recommendations_v1', []),
      mediaLists: safeParse('pixel_media_lists', []),

      // Gym Module Export
      gymExercises: safeParse('pixel_gym_exercises', []),
      gymRoutines: safeParse('pixel_gym_routines', []),
      gymWorkoutLogs: safeParse('pixel_gym_workout_logs', []),
      gymActiveWorkout: safeParse('pixel_gym_active_workout', null),
      gymBodyMetrics: safeParse('pixel_gym_body_metrics', []),
      gymProgressPhotos: safeParse('pixel_gym_progress_photos', []),
      gymUnitPref: localStorage.getItem('pixel_gym_unit_pref') || 'kg',
    };
    return data;
  },

  /**
   * Converts the full app data to a flattened CSV string
   */
  convertToCSV(data: FullExportData): string {
    const lines: string[] = [];
    
    // Metadata Header
    lines.push(`METADATA,version,${data.version},timestamp,${data.timestamp}`);
    lines.push(''); // Spacer

    // Helper to add entity rows
    const addEntities = (type: string, items: any[]) => {
      if (!items || items.length === 0) return;
      
      // Get all unique keys for headers
      const keys = Array.from(new Set(items.flatMap(item => Object.keys(item))));
      lines.push(`HEADER,${type},${keys.join(',')}`);
      
      items.forEach(item => {
        const values = keys.map(key => {
          const val = item[key];
          if (val === null || val === undefined) return '';
          if (typeof val === 'object') return `"${JSON.stringify(val).replace(/"/g, '""')}"`;
          return `"${String(val).replace(/"/g, '""')}"`;
        });
        lines.push(`DATA,${type},${values.join(',')}`);
      });
      lines.push(''); // Spacer
    };

    addEntities('SETTINGS', [data.settings]);
    addEntities('CATEGORIES', data.categories);
    addEntities('EXPENSES', data.expenses);
    addEntities('VEHICLES', data.vehicles);
    addEntities('MILEAGE', data.mileage);
    addEntities('FUEL', data.fuel);
    addEntities('WALLET', data.wallet);
    addEntities('DINING', data.dining);
    addEntities('CONTACTS', data.contacts);
    addEntities('TRIPS', data.trips);
    addEntities('REPORTS', data.reports || []);
    addEntities('RECURRING', data.recurring || []);
    addEntities('TEMPLATES', data.templates || []);
    if (data.meta) addEntities('META', [data.meta]);
    if (data.theme) addEntities('THEME', [{ value: data.theme }]);
    addEntities('MEDIA_RECOMMENDATIONS', data.mediaRecommendations || []);

    // Gym Entities
    addEntities('GYM_EXERCISES', data.gymExercises || []);
    addEntities('GYM_ROUTINES', data.gymRoutines || []);
    addEntities('GYM_WORKOUT_LOGS', data.gymWorkoutLogs || []);
    addEntities('GYM_BODY_METRICS', data.gymBodyMetrics || []);
    addEntities('GYM_PROGRESS_PHOTOS', data.gymProgressPhotos || []);
    if (data.gymUnitPref) addEntities('GYM_UNIT_PREF', [{ value: data.gymUnitPref }]);

    return lines.join('\n');
  },

  /**
   * Parses the flattened CSV back into FullExportData
   */
  parseCSV(csv: string): FullExportData {
    const lines = csv.split('\n');
    const data: FullExportData = {
      version: DATA_VERSION,
      timestamp: new Date().toISOString(),
      expenses: [],
      settings: {},
      categories: [],
      vehicles: [],
      mileage: [],
      fuel: [],
      wallet: [],
      dining: [],
      contacts: [],
      trips: [],
      reports: [],
      recurring: [],
      templates: [],
      meta: null,
      theme: 'dark',
      mediaRecommendations: [],

      gymExercises: [],
      gymRoutines: [],
      gymWorkoutLogs: [],
      gymActiveWorkout: null,
      gymBodyMetrics: [],
      gymProgressPhotos: [],
      gymUnitPref: 'kg',
    };

    let currentHeaders: string[] = [];
    let currentType = '';

    lines.forEach(line => {
      const parts = line.split(',');
      if (parts.length < 2) return;

      const rowType = parts[0];
      const entityType = parts[1];

      if (rowType === 'METADATA') {
        data.version = parts[2] || DATA_VERSION;
        data.timestamp = parts[4] || new Date().toISOString();
      } else if (rowType === 'HEADER') {
        currentType = entityType;
        currentHeaders = parts.slice(2);
      } else if (rowType === 'DATA' && currentType === entityType) {
        // Simple CSV parser for quoted values
        const valuesLine = parts.slice(2).join(',');
        const values: string[] = [];
        let currentVal = '';
        let inQuotes = false;
        
        for (let i = 0; i < valuesLine.length; i++) {
          const char = valuesLine[i];
          if (char === '"') {
            if (inQuotes && valuesLine[i+1] === '"') {
              currentVal += '"';
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (char === ',' && !inQuotes) {
            values.push(currentVal);
            currentVal = '';
          } else {
            currentVal += char;
          }
        }
        values.push(currentVal);

        const rowData: any = {};
        currentHeaders.forEach((header, index) => {
          let val = values[index];
          if (val === undefined || val === '') {
            rowData[header] = null;
          } else {
            try {
              if (val.startsWith('{') || val.startsWith('[')) {
                rowData[header] = JSON.parse(val);
              } else if (!isNaN(Number(val)) && val.trim() !== '') {
                rowData[header] = Number(val);
              } else if (val === 'true') {
                rowData[header] = true;
              } else if (val === 'false') {
                rowData[header] = false;
              } else {
                rowData[header] = val;
              }
            } catch (e) {
              rowData[header] = val;
            }
          }
        });

        if (currentType === 'SETTINGS') data.settings = rowData;
        else if (currentType === 'CATEGORIES') data.categories.push(rowData);
        else if (currentType === 'EXPENSES') data.expenses.push(rowData);
        else if (currentType === 'VEHICLES') data.vehicles.push(rowData);
        else if (currentType === 'MILEAGE') data.mileage.push(rowData);
        else if (currentType === 'FUEL') data.fuel.push(rowData);
        else if (currentType === 'WALLET') data.wallet.push(rowData);
        else if (currentType === 'DINING') data.dining.push(rowData);
        else if (currentType === 'CONTACTS') data.contacts.push(rowData);
        else if (currentType === 'TRIPS') data.trips.push(rowData);
        else if (currentType === 'REPORTS') data.reports?.push(rowData);
        else if (currentType === 'RECURRING') data.recurring?.push(rowData);
        else if (currentType === 'TEMPLATES') data.templates?.push(rowData);
        else if (currentType === 'META') data.meta = rowData;
        else if (currentType === 'THEME') data.theme = rowData.value;
        else if (currentType === 'MEDIA_RECOMMENDATIONS') data.mediaRecommendations?.push(rowData);
        else if (currentType === 'GYM_EXERCISES') data.gymExercises?.push(rowData);
        else if (currentType === 'GYM_ROUTINES') data.gymRoutines?.push(rowData);
        else if (currentType === 'GYM_WORKOUT_LOGS') data.gymWorkoutLogs?.push(rowData);
        else if (currentType === 'GYM_BODY_METRICS') data.gymBodyMetrics?.push(rowData);
        else if (currentType === 'GYM_PROGRESS_PHOTOS') data.gymProgressPhotos?.push(rowData);
        else if (currentType === 'GYM_UNIT_PREF') data.gymUnitPref = rowData.value;
      }
    });

    return data;
  },

  /**
   * Imports full application data and persists it
   */
  async importData(content: string, format: 'json' | 'csv' = 'json'): Promise<boolean> {
    try {
      console.log(`[Data Migration] Starting ${format} import...`);
      let data: FullExportData;
      
      if (format === 'json') {
        data = JSON.parse(content) as FullExportData;
      } else {
        data = this.parseCSV(content);
      }
      
      // Basic validation
      if (!data.version) {
        throw new Error('Missing version in backup file');
      }

      // Helper to set data if it exists in the import
      const syncKey = async (key: string, value: any) => {
        if (value !== undefined && value !== null) {
          console.log(`[Data Migration] Syncing ${key}...`);
          const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
          await storageEngine.set(key, stringValue);
        }
      };

      await syncKey('reimburse_expenses_v2', data.expenses);
      await syncKey('reimburse_settings_v2', data.settings);
      await syncKey('reimburse_categories_v1', data.categories);
      await syncKey('reimburse_vehicles_v1', data.vehicles);
      await syncKey('reimburse_mileage_v1', data.mileage);
      await syncKey('reimburse_fuel_v1', data.fuel);
      await syncKey('reimburse_wallet_v1', data.wallet);
      await syncKey('reimburse_food_v1', data.dining);
      await syncKey('reimburse_food_recommendations_v1', data.diningRecommendations);
      await syncKey('reimburse_contacts', data.contacts);
      await syncKey('reimburse_trips', data.trips);
      await syncKey('reimburse_reports_v1', data.reports);
      await syncKey('reimburse_recurring_v1', data.recurring);
      await syncKey('reimburse_templates_v1', data.templates);
      await syncKey('reimburse_meta_v1', data.meta);
      await syncKey('reimburse_theme', data.theme);
      await syncKey('reimburse_media_recommendations_v1', data.mediaRecommendations);
      await syncKey('pixel_media_lists', data.mediaLists);

      // Sync Gym module data
      await syncKey('pixel_gym_exercises', data.gymExercises);
      await syncKey('pixel_gym_routines', data.gymRoutines);
      await syncKey('pixel_gym_workout_logs', data.gymWorkoutLogs);
      await syncKey('pixel_gym_active_workout', data.gymActiveWorkout);
      await syncKey('pixel_gym_body_metrics', data.gymBodyMetrics);
      await syncKey('pixel_gym_progress_photos', data.gymProgressPhotos);
      await syncKey('pixel_gym_unit_pref', data.gymUnitPref);

      // Notify UI listeners
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('gym-updated'));
        window.dispatchEvent(new Event('settings-updated'));
        window.dispatchEvent(new Event('expenses-updated'));
      }

      console.log('[Data Migration] Import successful');
      return true;
    } catch (error) {
      console.error('[Data Migration] Import failed:', error);
      return false;
    }
  },

  /**
   * Downloads the data as a JSON/CSV file (Web) or shares it (Mobile)
   */
  async downloadBackup(format: 'json' | 'csv' = 'json') {
    const data = this.exportAllData();
    const content = format === 'json' 
      ? JSON.stringify(data, null, 2) 
      : this.convertToCSV(data);
      
    const date = new Date().toISOString().split('T')[0];
    const fileName = `buxman-backup-${date}.${format}`;
    const mimeType = format === 'json' ? 'application/json' : 'text/csv';

    // Handle Mobile Native Platform
    if (Capacitor.isNativePlatform()) {
      try {
        const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
        const { Share } = await import('@capacitor/share');

        // 1. Write file to temporary storage
        const result = await Filesystem.writeFile({
          path: fileName,
          data: content,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });

        // 2. Open Native Share sheet
        await Share.share({
          title: 'Buxman Backup',
          text: `Full app backup in ${format.toUpperCase()} format`,
          url: result.uri,
          dialogTitle: 'Save or Share Backup',
        });
        
        return true;
      } catch (e) {
        console.error('[Data Migration] Native export failed:', e);
        return false;
      }
    }

    // Handle Web Platform
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return true;
    } catch (e) {
      console.error('[Data Migration] Web export failed:', e);
      return false;
    }
  },

  /**
   * Triggers native file picker and imports the selected data
   */
  async pickAndImportData(): Promise<boolean> {
    if (!Capacitor.isNativePlatform() || !(window as any).NativeBridge) {
      return false;
    }

    return new Promise((resolve) => {
      const handler = async (event: any) => {
        window.removeEventListener('file-picked', handler);
        if (event.detail && event.detail.content) {
          const content = event.detail.content;
          const format = content.trim().startsWith('{') ? 'json' : 'csv';
          const success = await this.importData(content, format);
          resolve(success);
        } else {
          resolve(false);
        }
      };

      window.addEventListener('file-picked', handler);
      (window as any).NativeBridge.pickFile();
      
      setTimeout(() => {
        window.removeEventListener('file-picked', handler);
        resolve(false);
      }, 60000);
    });
  }
};
