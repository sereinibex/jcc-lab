import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jcc.s19unlock',
  appName: 'S19解锁助手',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#0b0f1a',
  },
};

export default config;
