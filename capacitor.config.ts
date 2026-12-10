import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jcclab.app',
  appName: '铲研所',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#f6f7f9',
  },
  android: {
    backgroundColor: '#f6f7f9',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT',
      backgroundColor: '#ffffff',
    },
    CapacitorUpdater: {
      autoUpdate: false,
      resetWhenUpdate: true,
      appReadyTimeout: 10000,
      statsUrl: '',
    },
  },
};

export default config;
