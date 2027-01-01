import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useOnboarding } from '@/context/onboarding-context';
import { hasActivePlan } from '@/utils/billing';

export default function Index() {
  const { isAuthReady, isAuthenticated, user } = useOnboarding();

  if (!isAuthReady) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#5B9EFF" />
      </View>
    );
  }

  if (isAuthenticated && hasActivePlan(user)) {
    return <Redirect href="/(tabs)/home" />;
  }

  if (isAuthenticated) {
    return <Redirect href="/(onboarding)/plan" />;
  }

  return <Redirect href="/(onboarding)/welcome" />;
}
