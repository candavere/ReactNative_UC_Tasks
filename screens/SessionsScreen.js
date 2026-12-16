import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../components/PrimaryButton';
import {
  createThread,
  deleteThread,
  listThreads,
  loadState,
  setActiveThread,
} from '../api/chatStore';
import { colors, radii, spacing, touchTarget, typography } from '../theme';

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleDateString();
}

export default function SessionsScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [threads, setThreads] = useState([]);

  const load = useCallback(async () => {
    setError(false);
    try {
      const state = await loadState();
      setThreads(listThreads(state));
    } catch (e) {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function openThread(id) {
    try {
      await setActiveThread(id);
      navigation.navigate('Tabs', { screen: 'Chat' });
    } catch (e) {
      setError(true);
    }
  }

  async function newChat() {
    try {
      await createThread();
      navigation.navigate('Tabs', { screen: 'Chat' });
    } catch (e) {
      setError(true);
    }
  }

  async function remove(id) {
    try {
      const state = await deleteThread(id);
      setThreads(listThreads(state));
    } catch (e) {
      setError(true);
    }
  }

  function confirmRemove(item) {
    const name = item.title || 'this conversation';
    const message = 'Delete "' + name + '"? This cannot be undone.';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) {
        remove(item.id);
      }
      return;
    }
    Alert.alert('Delete conversation', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => remove(item.id),
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Ionicons name="cloud-offline" size={40} color={colors.textMuted} />
        <Text style={styles.errorText}>Conversations could not be read. Try again.</Text>
        <PrimaryButton
          title="Retry"
          onPress={() => {
            setLoading(true);
            load();
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <FlatList
        data={threads}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <PrimaryButton title="New chat" onPress={newChat} testID="new-chat" />
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Pressable
              style={({ pressed }) => [styles.rowMain, pressed && styles.rowPressed]}
              onPress={() => openThread(item.id)}
              accessibilityRole="button"
              accessibilityLabel={'Open ' + item.title}
            >
              <Text style={styles.title} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.meta}>
                {formatDate(item.updatedAt)}
                {'  '}
                {item.messages.length} messages
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.delete, pressed && styles.rowPressed]}
              onPress={() => confirmRemove(item)}
              accessibilityRole="button"
              accessibilityLabel={'Delete ' + item.title}
            >
              <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="chatbubbles-outline" size={40} color={colors.textMuted} />
            <Text style={styles.emptyText}>No conversations yet. Start a new chat.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  errorText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    marginBottom: spacing.md,
  },
  separator: {
    height: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: spacing.md,
  },
  rowMain: {
    flex: 1,
    paddingVertical: spacing.md,
  },
  rowPressed: {
    opacity: 0.7,
  },
  title: {
    ...typography.label,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  delete: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: spacing.xl,
  },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
