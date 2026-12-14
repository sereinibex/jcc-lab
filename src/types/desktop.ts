export interface DesktopFetchResult {
  ok: boolean;
  status: number;
  text: string;
}

export interface DesktopOtaCheckResult {
  notes?:string;policy?:string;
  status: 'ready' | 'up-to-date' | 'error';
  version?: string;
  error?: string;
}

export interface DesktopAPI {
  isDesktop: boolean;
  setOverlayMode: (enabled: boolean) => Promise<void>;
  setAlwaysOnTop: (enabled: boolean) => Promise<void>;
  setOpacity: (value: number) => Promise<void>;
  setCollapsed: (collapsed: boolean) => Promise<void>;
  minimize: () => Promise<void>;
  toggleMaximize: () => Promise<void>;
  close: () => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  fetchJson: (url: string) => Promise<DesktopFetchResult>;
  confirmOtaReady: () => Promise<{ version: string }>;
  checkOtaUpdate: (device?:string) => Promise<DesktopOtaCheckResult>;
  applyOtaUpdate: () => Promise<{ applied: boolean; version?: string }>;
  onOtaReady: (cb: (payload: { version: string }) => void) => () => void;
  onOverlayChange: (cb: (enabled: boolean) => void) => () => void;
}

declare global {
  interface Window {
    desktopAPI?: DesktopAPI;
  }
}
