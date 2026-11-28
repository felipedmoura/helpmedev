import type { Locale } from '_enums/Locale';

export interface ApiInfo {
  name: string;
  version: string;
  api_version: string;
  locale: Locale;
  locales: Locale[];
  documentation_url: string | null;
}
