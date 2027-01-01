import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { useOnboarding } from '@/context/onboarding-context';
import { hasActivePlan } from '@/utils/billing';

export default function TabsLayout() {
  const { isAuthReady, isAuthenticated, user } = useOnboarding();

  if (!isAuthReady) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#5B9EFF" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(onboarding)/welcome" />;
  }

  if (!hasActivePlan(user)) {
    return <Redirect href="/(onboarding)/plan" />;
  }

  return <AppTabs />;
}
