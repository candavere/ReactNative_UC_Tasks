import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Screen from '../components/Screen';
import PrimaryButton from '../components/PrimaryButton';
import FormBanner from '../components/FormBanner';
import FormField from '../components/FormField';
import { readGeminiKey, writeGeminiKey, removeGeminiKey } from '../api/secureKey';
import { colors, radii, spacing, typography } from '../theme';

export default function ChatSettingsScreen() {
  const isFocused = useIsFocused();
  const [hasKey, setHasKey] = useState(false);
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (isFocused) {
      readGeminiKey().then((key) => {
        if (active) {
          setHasKey(Boolean(key));
        }
      });
    }
    return () => {
      active = false;
    };
  }, [isFocused]);

  async function handleSave() {
    setError('');
    if (value.trim() === '') {
      setError('Paste a key before saving.');
      return;
    }
    try {
      await writeGeminiKey(value);
      setValue('');
      setHasKey(true);
      setMessage('Key saved on this device.');
    } catch (e) {
      setError('The key could not be saved. Check device storage and try again.');
    }
  }

  async function handleClear() {
    setError('');
    try {
      await removeGeminiKey();
      setHasKey(false);
      setMessage('Key removed from this device.');
    } catch (e) {
      setError('The key could not be removed. Try again.');
    }
  }

  return (
    <Screen testID="chat-settings-screen">
      <Text style={styles.title}>Chat key</Text>
      <Text style={styles.note}>
        {hasKey
          ? 'A key is saved on this device. Chat requests read it from secure storage.'
          : 'No key is saved. Add one before sending a message.'}
      </Text>
      {Platform.OS === 'web' ? (
        <View style={styles.webNote}>
          <Text style={styles.webNoteText}>
            Key storage is not available in the web build. Use the app on a device.
          </Text>
        </View>
      ) : (
        <FormField
          label="Gemini key"
          value={value}
          onChangeText={setValue}
          placeholder="Paste your key"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Gemini key"
        />
      )}
      <FormBanner message={error} />
      {message !== '' ? <Text style={styles.status}>{message}</Text> : null}
      {Platform.OS === 'web' ? null : (
        <View style={styles.actions}>
          <PrimaryButton title="Save key" onPress={handleSave} testID="save-key" />
          <PrimaryButton
            title="Remove key"
            onPress={handleClear}
            variant="secondary"
            disabled={!hasKey}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.titleCompact,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  note: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: spacing.lg,
  },
  status: {
    ...typography.body,
    color: colors.success,
    marginTop: spacing.sm,
  },
  webNote: {
    backgroundColor: colors.accentSoft,
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  webNoteText: {
    ...typography.body,
    color: colors.text,
  },
  actions: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
});
