import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jcclab.app',
  appName: '铲研所',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#f6f7f9',
  },
};

export default config;
