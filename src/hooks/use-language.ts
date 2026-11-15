import { useAppState } from '@/data/store';
import type { Language } from '@/domain/countries';
import { deviceLanguage } from '@/i18n';

export function useLanguage(): Language {
  return useAppState().language ?? deviceLanguage();
}
