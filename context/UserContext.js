import React, { createContext, useContext, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const UserContext = createContext(null);

const KEY_PREFIX = 'userProfileV2:';
const PENDING_SETUP_PREFIX = 'profileSetupPendingV1:';

const defaultUser = {
  name: '',
  bio: '',
  profileImage: null,
  budgetPref: null,
  timePref: null,
  interests: [],
};

function keyFor(email) {
  return KEY_PREFIX + email.trim().toLowerCase();
}

function pendingKeyFor(email) {
  return PENDING_SETUP_PREFIX + email.trim().toLowerCase();
}

export function UserProvider({ children }) {
  const [user, setUser] = useState(defaultUser);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  async function isProfileSetupPending(nextEmail) {
    const clean = (nextEmail || '').trim().toLowerCase();
    if (!clean) {
      return false;
    }
    try {
      const value = await AsyncStorage.getItem(pendingKeyFor(clean));
      return value === 'true';
    } catch (e) {
      return false;
    }
  }

  async function beginProfileSetup(nextEmail) {
    const clean = (nextEmail || '').trim().toLowerCase();
    setEmail(clean);
    setUser(defaultUser);
    if (!clean) {
      return;
    }
    try {
      await AsyncStorage.setItem(pendingKeyFor(clean), 'true');
      await AsyncStorage.setItem(keyFor(clean), JSON.stringify(defaultUser));
    } catch (e) {
      return;
    }
  }

  async function loginAs(nextEmail) {
    const clean = nextEmail.trim().toLowerCase();
    setEmail(clean);
    setLoading(true);
    let loaded = defaultUser;
    let setupPending = false;
    try {
      const [saved, pendingFlag] = await Promise.all([
        AsyncStorage.getItem(keyFor(clean)),
        AsyncStorage.getItem(pendingKeyFor(clean)),
      ]);
      setupPending = pendingFlag === 'true';
      if (saved) {
        const parsed = JSON.parse(saved);
        loaded = { ...defaultUser, ...parsed };
      }
      setUser(loaded);
    } catch (e) {
      setUser(defaultUser);
    } finally {
      setLoading(false);
    }
    return { user: loaded, setupPending };
  }

  async function updateUser(next, options = {}) {
    const merged = { ...user, ...next };
    setUser(merged);
    if (!email) {
      return;
    }
    try {
      await AsyncStorage.setItem(keyFor(email), JSON.stringify(merged));
      if (options.completeSetup) {
        await AsyncStorage.removeItem(pendingKeyFor(email));
      }
    } catch (e) {
      return;
    }
  }

  function resetToDefaults() {
    setUser(defaultUser);
    setEmail('');
  }

  return (
    <UserContext.Provider
      value={{
        user,
        email,
        loading,
        loginAs,
        beginProfileSetup,
        isProfileSetupPending,
        updateUser,
        resetToDefaults,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  return useContext(UserContext);
}
