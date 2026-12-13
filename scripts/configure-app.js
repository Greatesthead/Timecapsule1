// Run inside the generated Expo app folder: sets the app name, id, icons and splash.
const fs = require('fs');
const j = JSON.parse(fs.readFileSync('app.json', 'utf8'));
const e = j.expo;

e.name = 'Baada';
e.slug = 'baada';
e.icon = './assets/baada/icon.png';
e.android = {
  ...(e.android || {}),
  package: 'com.dumile.baada',
  adaptiveIcon: {
    foregroundImage: './assets/baada/adaptive-foreground.png',
    monochromeImage: './assets/baada/adaptive-monochrome.png',
    backgroundColor: '#A5472B',
  },
};

const splash = {
  image: './assets/baada/splash.png',
  imageWidth: 200,
  resizeMode: 'contain',
  backgroundColor: '#1C1411',
  dark: { image: './assets/baada/splash.png', backgroundColor: '#1C1411' },
};
e.plugins = (e.plugins || []).map((p) => {
  const name = Array.isArray(p) ? p[0] : p;
  return name === 'expo-splash-screen' ? ['expo-splash-screen', splash] : p;
});

if (!e.plugins.some((p) => (Array.isArray(p) ? p[0] : p) === 'expo-audio')) {
  e.plugins.push(['expo-audio', { microphonePermission: 'Baada uses the microphone to record your voice notes.', enableBackgroundPlayback: false }]);
}

fs.writeFileSync('app.json', JSON.stringify(j, null, 2));
console.log('Configured app as', e.name, e.android.package);
