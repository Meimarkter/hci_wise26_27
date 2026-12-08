import { AssetType, defineAssets } from '@iwsdk/core';

const publicAssetUrl = (filePath: string): string =>
  `${import.meta.env.BASE_URL}${filePath.replace(/^\/+/u, '')}`;

const uikitml = (fileName: string, name: string) => ({
  url: publicAssetUrl(`ui/${fileName}.uikitml`),
  type: AssetType.UIKitML,
  name,
});

/** OnTime overlays: manifest ID = file name without extension. */
export default defineAssets({
  'status-chip': uikitml('status-chip', 'Status Chip'),
  'card-detect': uikitml('card-detect', 'Card Detect'),
  'card-think': uikitml('card-think', 'Card Think'),
  'card-listen': uikitml('card-listen', 'Card Listen'),
  'card-negotiate': uikitml('card-negotiate', 'Card Negotiate'),
  'card-summary': uikitml('card-summary', 'Card Summary'),
  'card-reminder': uikitml('card-reminder', 'Card Reminder'),
  'family-day': uikitml('family-day', 'Family Day'),
  'calendar-button': uikitml('calendar-button', 'Calendar Button'),
  'calendar-week': uikitml('calendar-week', 'Calendar Week'),
  'time-banner': uikitml('time-banner', 'Time Banner'),
  'gesture-feedback': uikitml('gesture-feedback', 'Gesture Feedback'),
  start: uikitml('start', 'Start Panel'),
  chime: {
    url: publicAssetUrl('audio/chime.mp3'),
    type: AssetType.Audio,
    name: 'Chime',
  },
});
