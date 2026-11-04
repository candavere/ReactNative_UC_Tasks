import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './navigation/AppNavigator';
import { UserProvider } from './context/UserContext';
import { VaultProvider } from './context/VaultContext';

export default function App() {
  return (
    <SafeAreaProvider>
      <UserProvider>
        <VaultProvider>
          <AppNavigator />
        </VaultProvider>
      </UserProvider>
    </SafeAreaProvider>
  );
}
