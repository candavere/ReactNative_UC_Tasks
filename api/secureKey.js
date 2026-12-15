import * as SecureStore from 'expo-secure-store';

const KEY = 'gemini_key';

export async function readGeminiKey() {
  try {
    const value = await SecureStore.getItemAsync(KEY);
    return value && value.trim() !== '' ? value.trim() : null;
  } catch (e) {
    return null;
  }
}

export async function writeGeminiKey(value) {
  const clean = (value || '').trim();
  if (clean === '') {
    await SecureStore.deleteItemAsync(KEY);
    return;
  }
  await SecureStore.setItemAsync(KEY, clean);
}

export async function removeGeminiKey() {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch (e) {
    return;
  }
}
