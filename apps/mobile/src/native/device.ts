import NativeOnPlotDevice from '../../specs/NativeOnPlotDevice';

export interface DeviceInfo {
  deviceId: string;
  deviceModel: string;
  appVersion: string;
  apiUrl: string;
  tileUrl: string;
  sdkInt: number;
}

let cached: Promise<DeviceInfo> | null = null;

export function getDeviceInfo(): Promise<DeviceInfo> {
  if (!cached) {
    cached = NativeOnPlotDevice.getDeviceInfo().catch((err: unknown) => {
      cached = null;
      throw err;
    });
  }
  return cached;
}

export function resetDeviceInfoCache(): void {
  cached = null;
}

export const randomUuid = (): Promise<string> => NativeOnPlotDevice.randomUuid();

export const secureStore = {
  get: (key: string) => NativeOnPlotDevice.secureGet(key),
  set: (key: string, value: string) => NativeOnPlotDevice.secureSet(key, value),
  remove: (key: string) => NativeOnPlotDevice.secureDelete(key),
};

export const prefs = {
  get: (key: string) => NativeOnPlotDevice.prefGet(key),
  set: (key: string, value: string) => NativeOnPlotDevice.prefSet(key, value),
  remove: (key: string) => NativeOnPlotDevice.prefDelete(key),
  async getJson<T>(key: string): Promise<T | null> {
    const raw = await NativeOnPlotDevice.prefGet(key);
    if (raw == null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  setJson: (key: string, value: unknown) => NativeOnPlotDevice.prefSet(key, JSON.stringify(value)),
};

/** Saves text as a file and opens the phone's share menu for it. */
export const shareFile = (fileName: string, content: string, mimeType: string, title: string): Promise<void> =>
  NativeOnPlotDevice.shareFile(fileName, content, mimeType, title);
