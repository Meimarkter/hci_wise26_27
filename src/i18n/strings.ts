/**
 * All visible copy of the headset UI, in German and English.
 * Runtime copy uses plain ASCII punctuation (see iwsdk-ui font guidance);
 * placeholders in braces are filled by `t()`.
 */
export type Lang = 'de' | 'en';

const de = {
  chipActive: 'Termini hört mit | Tom stimmt zu',
  chipIdle: 'Termini pausiert',
  startTitle: 'Termini',
  startBody: 'Brille aufsetzen und AR starten.',
  startButton: 'AR starten',
  detectEyebrow: 'Erkannt im Gespräch',
  detectWhen: '{day}, {time}',
  detectFree: 'frei',
  thinkEyebrow: 'Agent denkt mit',
  thinkCounterTitle: 'Lieber {day}, {time}?',
  thinkAltEyebrow: 'Neuer Vorschlag',
  thinkAltTitle: '{label}',
  thinkAltBody: '{comment}. Passt das?',
  loadLabel: 'Morgen: {hours} h Termine',
  gestureHint: 'Nicken = ja  |  Kopfschütteln = nein',
  btnYes: 'Ja',
  btnNo: 'Nein',
  btnOk: 'OK',
  btnAck: 'Verstanden',
  listenTitle: 'Okay, ich höre weiter zu ...',
  listenBody: 'Sagt einfach, was besser passt.',
  negLabel: 'Agents stimmen ab',
  negAgentM: 'Agent Mia',
  negAgentT: 'Agent Tom',
  sharedTitle: 'Geteilt',
  sharedTime: 'Zeit: {day}, {time}',
  sharedFood: 'Essen: {food}',
  sharedBudget: 'Budget: {budget}',
  privateTitle: 'Privat',
  privateBody: 'Termininhalte, Orte',
  negConfirm: 'Passt das so?',
  sumDone: 'Eingetragen in Mias und Toms Kalender',
  sumWhen: '{day}, {time} | {place}',
  sumRoute: '{minutes} min zu Fuß | los um {time}',
  remWhen: 'Heute {time}',
  remTitle: '{title} | {place}',
  remGo: 'Los in {minutes} min',
  reminderSpeech: 'In {minutes} Minuten los!',
  bannerText: '{day}, {time}',
};

export type StringKey = keyof typeof de;
export type Strings = Record<StringKey, string>;

const en: Strings = {
  chipActive: 'Termini is listening | Tom agreed',
  chipIdle: 'Termini paused',
  startTitle: 'Termini',
  startBody: 'Put on the headset and start AR.',
  startButton: 'Start AR',
  detectEyebrow: 'Detected in conversation',
  detectWhen: '{day}, {time}',
  detectFree: 'free',
  thinkEyebrow: 'Agent is thinking along',
  thinkCounterTitle: 'Rather {day}, {time}?',
  thinkAltEyebrow: 'New suggestion',
  thinkAltTitle: '{label}',
  thinkAltBody: '{comment}. Does that work?',
  loadLabel: 'Tomorrow: {hours} h of appointments',
  gestureHint: 'Nod = yes  |  Shake head = no',
  btnYes: 'Yes',
  btnNo: 'No',
  btnOk: 'OK',
  btnAck: 'Got it',
  listenTitle: 'Okay, I keep listening ...',
  listenBody: 'Just say what suits you better.',
  negLabel: 'Agents are negotiating',
  negAgentM: 'Agent Mia',
  negAgentT: 'Agent Tom',
  sharedTitle: 'Shared',
  sharedTime: 'Time: {day}, {time}',
  sharedFood: 'Food: {food}',
  sharedBudget: 'Budget: {budget}',
  privateTitle: 'Private',
  privateBody: 'Appointment details, places',
  negConfirm: 'Is that okay?',
  sumDone: "Added to Mia's and Tom's calendars",
  sumWhen: '{day}, {time} | {place}',
  sumRoute: '{minutes} min walk | leave at {time}',
  remWhen: 'Today {time}',
  remTitle: '{title} | {place}',
  remGo: 'Leave in {minutes} min',
  reminderSpeech: 'Leave in {minutes} minutes!',
  bannerText: '{day}, {time}',
};

export const strings: Record<Lang, Strings> = { de, en };

export function t(
  lang: Lang,
  key: StringKey,
  vars?: Record<string, string>,
): string {
  const template = strings[lang][key];
  if (vars == null) {
    return template;
  }
  return template.replace(/\{(\w+)\}/gu, (match, name: string) =>
    name in vars ? vars[name] : match,
  );
}
