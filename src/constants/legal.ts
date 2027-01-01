import { Linking } from 'react-native';

export const SITE_URL = 'https://microsubtracker.tajbirhossain.com';

export const LEGAL_URLS = {
  home: SITE_URL,
  privacy: `${SITE_URL}/privacy`,
  terms: `${SITE_URL}/terms`,
  support: `${SITE_URL}/support`,
} as const;

export type LegalPage = keyof typeof LEGAL_URLS;

export async function openLegalPage(page: LegalPage): Promise<void> {
  const url = LEGAL_URLS[page];
  const can = await Linking.canOpenURL(url);
  if (!can) {
    throw new Error(`Cannot open ${url}`);
  }
  await Linking.openURL(url);
}
