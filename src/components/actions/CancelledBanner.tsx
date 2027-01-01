import { useEffect } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { DashboardColors, type Subscription } from '@/constants/dashboard';
import { getCancelPageUrl } from '@/services/cancellation-service';

const VISIBLE_MS = 12_000;

type Props = {
  /** The subscription as it was before it was marked as cancelled. */
  subscription: Subscription;
  bottom: number;
  onUndo: () => void;
  onOpenGuide: () => void;
  onDismiss: () => void;
};

/** Confirms a one-tap cancel, with undo and a shortcut to stop the actual billing. */
export function CancelledBanner({ subscription, bottom, onUndo, onOpenGuide, onDismiss }: Props) {
  const cancelPageUrl = getCancelPageUrl(subscription);

  useEffect(() => {
    const timer = setTimeout(onDismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [subscription, onDismiss]);

  const finish = () => {
    if (cancelPageUrl) {
      Linking.openURL(cancelPageUrl).catch(onOpenGuide);
    } else {
      onOpenGuide();
    }
  };

  return (
    <View style={[styles.banner, { bottom }]} accessibilityLiveRegion="polite">
      <Text style={styles.title}>{subscription.name} marked as cancelled</Text>
      <Text style={styles.body}>
        If {subscription.name} still bills you, cancel with them too.
      </Text>
      <View style={styles.actions}>
        <Pressable style={styles.primary} onPress={finish} accessibilityRole="button">
          <Text style={styles.primaryText}>{cancelPageUrl ? 'Open cancel page' : 'Show me how'}</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={onUndo} accessibilityRole="button">
          <Text style={styles.secondaryText}>Undo</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 30,
    elevation: 14,
    gap: 6,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: DashboardColors.border,
    backgroundColor: DashboardColors.surfaceElevated,
  },
  title: {
    color: DashboardColors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    color: DashboardColors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  primary: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '700',
  },
  secondary: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: DashboardColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    color: DashboardColors.text,
    fontSize: 14,
    fontWeight: '700',
  },
});
