import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DashboardColors } from '@/constants/dashboard';
import { openLegalPage, type LegalPage } from '@/constants/legal';
import { OnboardingColors } from '@/constants/onboarding';

const LINKS: { page: LegalPage; label: string }[] = [
  { page: 'privacy', label: 'Privacy Policy' },
  { page: 'terms', label: 'Terms of Service' },
  { page: 'support', label: 'Support' },
];

type Props = {
  tone?: 'dashboard' | 'onboarding';
  compact?: boolean;
};

export function LegalLinks({ tone = 'dashboard', compact = false }: Props) {
  const linkColor = tone === 'onboarding' ? OnboardingColors.link : DashboardColors.accent;
  const muted = tone === 'onboarding' ? OnboardingColors.textMuted : DashboardColors.textMuted;

  return (
    <View style={[styles.wrap, compact && styles.compact]}>
      {LINKS.map((item, index) => (
        <View key={item.page} style={styles.row}>
          {index > 0 ? <Text style={[styles.sep, { color: muted }]}>·</Text> : null}
          <Pressable
            hitSlop={6}
            accessibilityRole="link"
            onPress={() => {
              void openLegalPage(item.page);
            }}>
            <Text style={[styles.link, { color: linkColor }]}>{item.label}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  compact: {
    justifyContent: 'flex-start',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sep: {
    fontSize: 13,
  },
  link: {
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
