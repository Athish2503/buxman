import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pixel.reimburse',
  appName: 'Buxman',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      fadeOutDuration: 0,
      backgroundColor: "#5659E8",
      showSpinner: false,
    },
  },
};

export default config;
