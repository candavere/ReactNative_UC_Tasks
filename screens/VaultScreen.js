import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ExperienceCard from '../components/ExperienceCard';
import { useVault } from '../context/VaultContext';

const colors = {
  background: '#F1F0FA',
  card: '#FFFFFF',
  text: '#1E1B2E',
  muted: '#6E6A8A',
  iconBg: '#ECEAFF',
  icon: '#5B4FE9',
  border: '#EDEBFA',
};

export default function VaultScreen() {
  const { savedList } = useVault();

  function renderCard({ item }) {
    return <ExperienceCard experience={item} />;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.heading}>Vault</Text>
      </View>
      {savedList.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={styles.card}>
            <View style={styles.iconRing}>
              <Ionicons name="bookmark" size={32} color={colors.icon} />
            </View>
            <Text style={styles.title}>Vault</Text>
            <Text style={styles.message}>
              Nothing saved yet. Tap the heart on an experience to keep it here.
            </Text>
          </View>
        </View>
      ) : (
        <FlatList
          data={savedList}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderCard}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text,
  },
  listContent: {
    padding: 16,
    paddingTop: 4,
    paddingBottom: 32,
  },
  separator: {
    height: 14,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#2A2550',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  iconRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.iconBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  message: {
    fontSize: 15,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 22,
  },
});
