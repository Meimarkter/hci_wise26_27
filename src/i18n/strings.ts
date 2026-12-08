/**
 * All visible copy of the headset UI, in German and English.
 * Runtime copy uses plain ASCII punctuation (see iwsdk-ui font guidance);
 * placeholders in braces are filled by `t()`.
 */
export type Lang = 'de' | 'en';

const de = {
  chipActive: 'OnTime hört mit | Tom stimmt zu',
  chipIdle: 'OnTime pausiert',
  startTitle: 'OnTime',
  startButton: 'AR starten',
  detectWhen: '{day}, {time}',
  detectFree: 'frei',
  thinkCounterTitle: 'Lieber {day}, {time}?',
  thinkAltTitle: '{label}',
  btnYes: 'Ja',
  btnNo: 'Nein',
  btnOk: 'OK',
  btnAck: 'Verstanden',
  listenTitle: 'Okay, ich höre weiter zu ...',
  negLabel: 'Agents stimmen ab',
  negAgentM: 'Agent Mia',
  negAgentT: 'Agent Tom',
  sharedTitle: 'Geteilt',
  sharedTime: 'Zeit: {day}, {time}',
  sharedFood: 'Essen: {food}',
  sharedBudget: 'Budget: {budget}',
  privateTitle: 'Privat',
  privateBody: 'Termininhalte, Orte',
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
  chipActive: 'OnTime is listening | Tom agreed',
  chipIdle: 'OnTime paused',
  startTitle: 'OnTime',
  startButton: 'Start AR',
  detectWhen: '{day}, {time}',
  detectFree: 'free',
  thinkCounterTitle: 'Rather {day}, {time}?',
  thinkAltTitle: '{label}',
  btnYes: 'Yes',
  btnNo: 'No',
  btnOk: 'OK',
  btnAck: 'Got it',
  listenTitle: 'Okay, I keep listening ...',
  negLabel: 'Agents are negotiating',
  negAgentM: 'Agent Mia',
  negAgentT: 'Agent Tom',
  sharedTitle: 'Shared',
  sharedTime: 'Time: {day}, {time}',
  sharedFood: 'Food: {food}',
  sharedBudget: 'Budget: {budget}',
  privateTitle: 'Private',
  privateBody: 'Appointment details, places',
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
