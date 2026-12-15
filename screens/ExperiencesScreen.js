import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ExperienceCard from '../components/ExperienceCard';
import PrimaryButton from '../components/PrimaryButton';
import Chip from '../components/Chip';
import { listExperiences, deleteExperience } from '../api/experiencesApi';
import { useVault } from '../context/VaultContext';
import { colors as theme } from '../theme';

const colors = {
  background: theme.background,
  active: theme.primary,
  text: theme.text,
  muted: theme.textMuted,
  border: theme.borderStrong,
  card: theme.card,
  placeholder: theme.placeholder,
};

export default function ExperiencesScreen({ navigation }) {
  const [experiences, setExperiences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('All');
  const [locationQuery, setLocationQuery] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const isFocused = useIsFocused();
  const { removeFromVault } = useVault();

  async function load() {
    setError('');
    try {
      const list = await listExperiences();
      setExperiences(list);
    } catch (e) {
      setError('fetch');
    }
  }

  useEffect(() => {
    let active = true;
    async function run() {
      await load();
      if (active) {
        setLoading(false);
        setRefreshing(false);
      }
    }
    if (isFocused) {
      run();
    }
    return () => {
      active = false;
    };
  }, [isFocused]);

  async function handleRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const categorySet = new Set();
  experiences.forEach((item) => {
    if (item.category) {
      categorySet.add(item.category);
    }
  });
  const categories = ['All', ...Array.from(categorySet).sort()];

  const budgetLimit = Number(maxBudget);
  const hasValidBudget = maxBudget.trim() !== '' && Number.isFinite(budgetLimit);
  const filteredExperiences = experiences.filter((item) => {
    if (category !== 'All' && item.category !== category) {
      return false;
    }
    const query = locationQuery.trim().toLowerCase();
    if (query !== '' && !item.location.toLowerCase().includes(query)) {
      return false;
    }
    if (hasValidBudget && item.budget > budgetLimit) {
      return false;
    }
    return true;
  });
  const anyFilterActive =
    category !== 'All' || locationQuery.trim() !== '' || maxBudget.trim() !== '';

  function handleEdit(experience) {
    navigation.navigate('ExperienceForm', { experience });
  }

  async function deleteNow(experience) {
    try {
      await deleteExperience(experience.id);
      setExperiences((current) =>
        current.filter((item) => item.id !== experience.id),
      );
      removeFromVault(experience.id);
    } catch (e) {
      const message = 'Could not delete the experience. Check your connection and try again.';
      if (Platform.OS === 'web') {
        window.alert(message);
      } else {
        Alert.alert('Could not delete', message);
      }
    }
  }

  function confirmDelete(experience) {
    const message =
      'Delete "' + (experience.title || 'this experience') + '"? This cannot be undone.';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) {
        deleteNow(experience);
      }
      return;
    }
    Alert.alert('Delete experience', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteNow(experience),
      },
    ]);
  }

  function handleRetry() {
    setLoading(experiences.length === 0);
    load().finally(() => {
      setLoading(false);
      setRefreshing(false);
    });
  }

  function renderCard({ item }) {
    return (
      <ExperienceCard
        experience={item}
        onEdit={handleEdit}
        onDelete={confirmDelete}
      />
    );
  }

  if (loading && experiences.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.active} />
        </View>
      </SafeAreaView>
    );
  }

  if (error !== '' && experiences.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.centered}>
          <Ionicons name="cloud-offline" size={40} color={colors.muted} />
          <Text style={styles.errorText}>
            Couldn't load experiences. Check your connection and try again.
          </Text>
          <PrimaryButton title="Retry" onPress={handleRetry} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.heading}>Experiences</Text>
        <Pressable
          style={({ pressed }) => [styles.addButton, pressed && styles.addButtonPressed]}
          onPress={() => navigation.navigate('ExperienceForm')}
          accessibilityLabel="Add experience"
          accessibilityRole="button"
        >
          <Ionicons name="add" size={26} color="#FFFFFF" />
        </Pressable>
      </View>
      <View style={styles.chipRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categories.map((item) => (
            <Chip
              key={item}
              label={item}
              selected={category === item}
              onPress={() => setCategory(item)}
            />
          ))}
        </ScrollView>
      </View>
      <View style={styles.filters}>
        <TextInput
          style={[styles.compactInput, styles.locationInput]}
          placeholder="Location"
          placeholderTextColor={colors.placeholder}
          value={locationQuery}
          onChangeText={setLocationQuery}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Filter by location"
        />
        <TextInput
          style={[styles.compactInput, styles.budgetInput]}
          placeholder={'Max \u20B9'}
          placeholderTextColor={colors.placeholder}
          value={maxBudget}
          onChangeText={setMaxBudget}
          keyboardType="numeric"
          autoCorrect={false}
          accessibilityLabel="Maximum budget"
        />
      </View>
      <FlatList
        data={filteredExperiences}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderCard}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.active}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons
              name={anyFilterActive ? 'search' : 'sparkles'}
              size={40}
              color={colors.muted}
            />
            <Text style={styles.emptyText}>
              {anyFilterActive
                ? 'No experiences match these filters.'
                : 'No experiences yet. Tap + to add your first one.'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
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
    padding: 24,
  },
  errorText: {
    fontSize: 16,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 20,
    lineHeight: 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.active,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonPressed: {
    opacity: 0.75,
  },
  chipRow: {
    paddingLeft: 16,
    paddingBottom: 4,
    flexGrow: 0,
  },
  filters: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  compactInput: {
    height: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.text,
  },
  locationInput: {
    flex: 2,
    marginRight: 8,
  },
  budgetInput: {
    flex: 1,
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
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 15,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 14,
  },
});
