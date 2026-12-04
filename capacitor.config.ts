import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jcc.s19unlock',
  appName: 'S19解锁助手',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#f6f7f9',
  },
};

export default config;
