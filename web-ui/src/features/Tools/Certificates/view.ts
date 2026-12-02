import type { TFunction } from 'i18next';

import { useToolTranslation } from '_features/Tools/tool-context';

import type { Validity } from './x509';

export function validityText(validity: Validity, t: TFunction): string {
  switch (validity.state) {
    case 'valid':
      return t('expiresIn', { count: validity.days });
    case 'expired':
      return t('expiredAgo', { count: validity.days });
    default:
      return t('startsIn', { count: validity.days });
  }
}

export function useDateFormat() {
  const { i18n } = useToolTranslation();

  return new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long', timeStyle: 'long', timeZone: 'UTC' });
}
