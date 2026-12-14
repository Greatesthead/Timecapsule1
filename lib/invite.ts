export const SITE_URL = 'https://greatesthead.github.io/Timecapsule1/';

export function prettyCode(code: string) {
  return code.replace(/(.{4})(?=.)/g, '$1-');
}

export function inviteMessage(title: string, opens: Date, code: string) {
  return [
    `I sealed a time capsule for you in Baada: "${title}".`,
    `It opens on ${opens.toLocaleDateString()}. Nobody can peek before then.`,
    '',
    `1. Open ${SITE_URL}`,
    '2. Create a free account',
    `3. Tap Shared, then enter this code: ${prettyCode(code)}`,
  ].join('\n');
}
