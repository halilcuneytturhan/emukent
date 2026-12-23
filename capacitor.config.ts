import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.emukent.app',
  appName: 'Emu Kent',
  webDir: 'dist',
  backgroundColor: '#073C4D',
  // Yalnız simülatör denetiminde: web günlüğü Release derlemede de yazılsın.
  loggingBehavior: process.env.EMU_GUNLUK ? 'production' : 'none',
  ios: { contentInset: 'never', scrollEnabled: false, allowsLinkPreview: false },
  plugins: {
    // Web tarafı hazır olunca kendisi kapatır (src/main.ts); bir şey ters giderse 6 sn sonra kapanır.
    SplashScreen: { launchAutoHide: true, launchShowDuration: 6000, backgroundColor: '#073C4D', showSpinner: false },
  },
}
export default config
