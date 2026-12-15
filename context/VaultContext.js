import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebaseConfig';

const VaultContext = createContext(null);

export function VaultProvider({ children }) {
  const [saved, setSaved] = useState({});
  const lastUidRef = useRef(null);

  useEffect(() => {
    if (!auth) {
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const uid = user ? user.uid : null;
      if (lastUidRef.current !== uid) {
        lastUidRef.current = uid;
        setSaved({});
      }
    });
    return unsubscribe;
  }, []);

  function isSaved(id) {
    return Boolean(saved[id]);
  }

  function toggleSave(experience) {
    setSaved((current) => {
      const next = { ...current };
      if (next[experience.id]) {
        delete next[experience.id];
      } else {
        next[experience.id] = experience;
      }
      return next;
    });
  }

  function removeFromVault(id) {
    setSaved((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function refreshSaved(experience) {
    setSaved((current) => {
      if (!current[experience.id]) {
        return current;
      }
      return { ...current, [experience.id]: experience };
    });
  }

  function clearVault() {
    setSaved({});
  }

  const savedList = Object.keys(saved).map((key) => saved[key]);

  return (
    <VaultContext.Provider
      value={{
        saved,
        savedList,
        isSaved,
        toggleSave,
        removeFromVault,
        refreshSaved,
        clearVault,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault() {
  return useContext(VaultContext);
}
