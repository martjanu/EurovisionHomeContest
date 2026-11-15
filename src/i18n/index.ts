import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Language } from '@/domain/countries';

import { en } from './en';
import { lt } from './lt';

export function deviceLanguage(): Language {
  return getLocales()[0]?.languageCode === 'lt' ? 'lt' : 'en';
}

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: { lt: { translation: lt }, en: { translation: en } },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
