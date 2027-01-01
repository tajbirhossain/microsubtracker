import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { useOnboarding } from '@/context/onboarding-context';

/** Confirms, erases the account on the server and this device, then signs out. */
export function useDeleteAccount() {
  const { removeAccount } = useOnboarding();
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = useCallback(() => {
    if (deleting) return;
    Alert.alert(
      'Delete account?',
      'This permanently deletes your Micro Sub Tracker account and everything you track. It does not stop Google Play billing. If you have Plus or Pro, cancel it in Google Play too.',
      [
        { text: 'Keep account', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDeleting(true);
              try {
                await removeAccount();
                router.replace('/(onboarding)/welcome');
              } catch (error) {
                Alert.alert(
                  'Could not delete account',
                  error instanceof Error ? error.message : 'Please try again.'
                );
              } finally {
                setDeleting(false);
              }
            })();
          },
        },
      ]
    );
  }, [deleting, removeAccount]);

  return { deleting, confirmDelete };
}
