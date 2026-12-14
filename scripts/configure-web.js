// Run inside the generated Expo app folder to prepare the website build.
const fs = require('fs');
const j = JSON.parse(fs.readFileSync('app.json', 'utf8'));
const e = j.expo;
e.name = 'Baada';
e.slug = 'baada';
e.web = { ...(e.web || {}), bundler: 'metro', output: 'single', favicon: './assets/baada/favicon.png' };
// The site lives at https://<user>.github.io/Timecapsule1/ . Use '' if you move it to its own domain.
e.experiments = { ...(e.experiments || {}), baseUrl: '/Timecapsule1' };
fs.writeFileSync('app.json', JSON.stringify(j, null, 2));
console.log('Configured web build for', e.experiments.baseUrl);
