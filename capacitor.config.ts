import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.web.idalerts',
  appName: 'ID Alerts',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#FFFFFF',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
