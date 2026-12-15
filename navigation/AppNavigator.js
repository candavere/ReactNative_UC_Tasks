import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebaseConfig';
import { useUser } from '../context/UserContext';
import LoadingView from '../components/LoadingView';
import ExperiencesScreen from '../screens/ExperiencesScreen';
import ExperienceFormScreen from '../screens/ExperienceFormScreen';
import VaultScreen from '../screens/VaultScreen';
import ProfileScreen from '../screens/ProfileScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import ProfileSetupScreen from '../screens/ProfileSetupScreen';
import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import ChatScreen from '../screens/ChatScreen';
import ChatSettingsScreen from '../screens/ChatSettingsScreen';
import SessionsScreen from '../screens/SessionsScreen';
import { colors as theme } from '../theme';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const colors = {
  active: theme.primary,
  inactive: theme.inactive,
  headerBg: theme.card,
  headerText: theme.text,
};

function TabNavigator() {
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.active,
        tabBarInactiveTintColor: colors.inactive,
        tabBarIcon: ({ color, size }) => {
          let iconName = 'home';
          if (route.name === 'HomeTab') iconName = 'home';
          if (route.name === 'Vault') iconName = 'bookmark';
          if (route.name === 'Chat') iconName = 'chatbubbles';
          if (route.name === 'Profile') iconName = 'person';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tabs.Screen
        name="HomeTab"
        component={ExperiencesScreen}
        options={{ title: 'Experiences' }}
      />
      <Tabs.Screen
        name="Vault"
        component={VaultScreen}
        options={{ title: 'Vault' }}
      />
      <Tabs.Screen
        name="Chat"
        component={ChatScreen}
        options={{ title: 'Chat' }}
      />
      <Tabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
    </Tabs.Navigator>
  );
}

export default function AppNavigator() {
  const { loginAs, isProfileSetupPending } = useUser();
  const [initialRoute, setInitialRoute] = useState(auth ? null : 'Login');

  useEffect(() => {
    if (!auth) {
      return undefined;
    }
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      unsubscribe();
      if (!active) {
        return;
      }
      if (!fbUser) {
        setInitialRoute('Login');
        return;
      }
      const userEmail = fbUser.email || '';
      await loginAs(userEmail);
      const pending = await isProfileSetupPending(userEmail);
      if (active) {
        setInitialRoute(pending ? 'ProfileSetup' : 'Tabs');
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (!initialRoute) {
    return <LoadingView />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerStyle: { backgroundColor: colors.headerBg },
          headerTintColor: colors.headerText,
          headerTitleStyle: { fontWeight: '600' },
        }}
      >
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ title: 'Log In', headerShown: false }}
        />
        <Stack.Screen
          name="Signup"
          component={SignupScreen}
          options={{ title: 'Sign Up', headerShown: false }}
        />
        <Stack.Screen
          name="ProfileSetup"
          component={ProfileSetupScreen}
          options={{
            title: 'Set up your profile',
            headerBackVisible: false,
            headerLeft: () => null,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="Tabs"
          component={TabNavigator}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="EditProfile"
          component={EditProfileScreen}
          options={{ title: 'Edit Profile' }}
        />
        <Stack.Screen
          name="ExperienceForm"
          component={ExperienceFormScreen}
          options={{ title: 'Experience' }}
        />
        <Stack.Screen
          name="ChatSettings"
          component={ChatSettingsScreen}
          options={{ title: 'Chat settings' }}
        />
        <Stack.Screen
          name="Sessions"
          component={SessionsScreen}
          options={{ title: 'Conversations' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
