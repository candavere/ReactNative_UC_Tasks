import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useUser } from '../context/UserContext';
import Chip from './Chip';
import FormField from './FormField';
import PrimaryButton from './PrimaryButton';
import {
  colors,
  contentMaxWidth,
  radii,
  spacing,
  touchTarget,
  typography,
} from '../theme';

export const ALL_INTERESTS = [
  'Food crawl',
  'Night owl',
  'Live gigs',
  'Trail days',
  'Coffee hopping',
  'Arcade nights',
  'Film club',
  'Thrift hunting',
  'Board games',
  'Road trips',
  'Museums',
  'Standup',
  'Your Mom',
];

export const TIME_OPTIONS = [
  { label: 'Quick one (1 hr)', value: 1 },
  { label: 'An evening (3 hrs)', value: 3 },
  { label: 'Half day (6 hrs)', value: 6 },
  { label: 'Full day (10 hrs)', value: 10 },
];

const DIGITS_ONLY = /^\d+$/;

function getNameError(value) {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return 'Name is required.';
  }
  if (trimmed.length < 2) {
    return 'Name must be at least 2 characters.';
  }
  if (trimmed.length > 40) {
    return 'Name must be 40 characters or fewer.';
  }
  return '';
}

function getBudgetError(value) {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return 'Budget is required.';
  }
  if (!DIGITS_ONLY.test(trimmed)) {
    return 'Enter a whole number with no letters or symbols.';
  }
  if (trimmed.length > 6) {
    return 'Enter at most 6 digits.';
  }
  if (Number(trimmed) <= 0) {
    return 'Enter a budget above 0.';
  }
  return '';
}

function getTimeError(value) {
  return TIME_OPTIONS.some((option) => option.value === value)
    ? ''
    : 'Pick how much time you have.';
}

function getInterestsError(list) {
  return Array.isArray(list) && list.length > 0
    ? ''
    : 'Pick at least one interest.';
}

/** Shared profile form used by both initial setup and profile editing. */
export default function ProfileForm({ submitLabel, onSubmit, testID }) {
  const { user } = useUser();
  const initialInterests = Array.isArray(user.interests) ? user.interests : [];
  const initialCustom = initialInterests.filter(
    (item) => !ALL_INTERESTS.includes(item),
  );

  const [name, setName] = useState(user.name || '');
  const [bio, setBio] = useState(user.bio || '');
  const [budget, setBudget] = useState(
    user.budgetPref != null ? String(user.budgetPref) : '',
  );
  const [time, setTime] = useState(user.timePref ?? null);
  const [interests, setInterests] = useState(initialInterests);
  const [customInterests, setCustomInterests] = useState(initialCustom);
  const [image, setImage] = useState(user.profileImage || null);

  const [nameTouched, setNameTouched] = useState(false);
  const [budgetTouched, setBudgetTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [customError, setCustomError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);

  const displayedInterests = [...ALL_INTERESTS, ...customInterests];
  const nameError =
    nameTouched || submitAttempted ? getNameError(name) : '';
  const budgetError =
    budgetTouched || submitAttempted ? getBudgetError(budget) : '';
  const timeError = submitAttempted ? getTimeError(time) : '';
  const interestsError = submitAttempted ? getInterestsError(interests) : '';

  async function pickImage() {
    setPhotoError('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPhotoError('Photo permission is needed to choose a profile picture.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        setImage(result.assets[0].uri);
      }
    } catch (e) {
      setPhotoError('The photo could not be selected. Try again.');
    }
  }

  function toggleInterest(item) {
    if (interests.includes(item)) {
      setInterests(interests.filter((entry) => entry !== item));
    } else {
      setInterests([...interests, item]);
    }
  }

  function handleAddCustomInterest() {
    const trimmed = customInput.trim();
    if (trimmed === '') {
      setCustomError('Enter an interest.');
      return;
    }
    const existing = displayedInterests.find(
      (item) => item.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) {
      if (!interests.includes(existing)) {
        setInterests([...interests, existing]);
      }
    } else {
      setCustomInterests([...customInterests, trimmed]);
      setInterests([...interests, trimmed]);
    }
    setCustomInput('');
    setCustomError('');
    setShowCustomInput(false);
  }

  async function handleSubmit() {
    setSubmitAttempted(true);
    setNameTouched(true);
    setBudgetTouched(true);

    const hasErrors =
      getNameError(name) !== '' ||
      getBudgetError(budget) !== '' ||
      getTimeError(time) !== '' ||
      getInterestsError(interests) !== '';
    if (hasErrors) {
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        bio: bio.trim(),
        budgetPref: Number(budget.trim()),
        timePref: time,
        interests,
        profileImage: image,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        testID={testID}
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inner}>
          <Pressable
            onPress={pickImage}
            style={styles.avatarWrap}
            accessibilityRole="button"
            accessibilityLabel="Choose profile photo"
          >
            {image ? (
              <Image source={{ uri: image }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarEmpty]}>
                <Ionicons name="person" size={48} color={colors.textMuted} />
              </View>
            )}
            <View style={styles.badge}>
              <Ionicons name="camera" size={16} color={colors.textOnPrimary} />
            </View>
          </Pressable>
          {image ? (
            <Pressable
              onPress={() => setImage(null)}
              style={styles.removeWrap}
              accessibilityRole="button"
              accessibilityLabel="Remove Photo"
            >
              <Text style={styles.removeText}>Remove Photo</Text>
            </Pressable>
          ) : null}
          {photoError !== '' ? (
            <Text style={styles.photoError}>{photoError}</Text>
          ) : null}

          <FormField
            label="Name"
            value={name}
            onChangeText={setName}
            onBlur={() => setNameTouched(true)}
            placeholder="e.g. Aarav"
            error={nameError}
          />
          <FormField
            label="Bio"
            value={bio}
            onChangeText={setBio}
            placeholder="One line about what you like doing"
            multiline={true}
            tall={true}
          />
          <FormField
            label={'Max budget per outing (\u20B9)'}
            value={budget}
            onChangeText={setBudget}
            onBlur={() => setBudgetTouched(true)}
            placeholder="e.g. 300"
            keyboardType="numeric"
            error={budgetError}
          />

          <Text style={styles.sectionLabel}>Available time</Text>
          <View style={styles.chips}>
            {TIME_OPTIONS.map((option) => (
              <Chip
                key={option.label}
                label={option.label}
                selected={time === option.value}
                onPress={() => setTime(option.value)}
              />
            ))}
          </View>
          <View style={styles.errorSlot}>
            {timeError !== '' ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {timeError}
              </Text>
            ) : null}
          </View>

          <Text style={styles.sectionLabel}>Interests</Text>
          <View style={styles.chips}>
            {displayedInterests.map((item) => (
              <Chip
                key={item}
                label={item}
                selected={interests.includes(item)}
                onPress={() => toggleInterest(item)}
              />
            ))}
            <Chip
              label="Add your own"
              selected={showCustomInput}
              onPress={() => {
                setShowCustomInput((current) => !current);
                setCustomError('');
              }}
            />
          </View>
          <View style={styles.errorSlot}>
            {interestsError !== '' ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {interestsError}
              </Text>
            ) : null}
          </View>

          {showCustomInput ? (
            <FormField
              label="Custom interest"
              value={customInput}
              onChangeText={(text) => {
                setCustomInput(text);
                if (customError !== '') {
                  setCustomError('');
                }
              }}
              onBlur={() => {
                if (customInput.length > 0 && customInput.trim() === '') {
                  setCustomError('Enter an interest.');
                }
              }}
              onSubmitEditing={handleAddCustomInterest}
              returnKeyType="done"
              placeholder="e.g. Climbing"
              error={customError}
              rightAdornment={
                <Pressable
                  onPress={handleAddCustomInterest}
                  accessibilityRole="button"
                  accessibilityLabel="Add custom interest"
                  style={({ pressed }) => [
                    styles.addChipButton,
                    pressed && styles.addChipPressed,
                  ]}
                >
                  <Text style={styles.addChipText}>Add</Text>
                </Pressable>
              }
            />
          ) : null}

          <View style={styles.submitWrap}>
            <PrimaryButton
              title={submitLabel}
              onPress={handleSubmit}
              loading={saving}
              testID="profile-submit"
            />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  inner: {
    width: '100%',
    maxWidth: contentMaxWidth,
    alignSelf: 'center',
  },
  avatarWrap: {
    alignSelf: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
  },
  avatarEmpty: {
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.card,
  },
  removeWrap: {
    alignSelf: 'center',
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.xs,
  },
  removeText: {
    ...typography.label,
    color: colors.error,
  },
  photoError: {
    ...typography.caption,
    color: colors.error,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: spacing.xs + 2,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  errorSlot: {
    minHeight: 18,
    marginBottom: spacing.xs,
    justifyContent: 'center',
  },
  error: {
    ...typography.caption,
    color: colors.error,
  },
  addChipButton: {
    minWidth: touchTarget,
    minHeight: touchTarget - 8,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addChipPressed: {
    opacity: 0.7,
  },
  addChipText: {
    ...typography.label,
    color: colors.primary,
  },
  submitWrap: {
    marginTop: spacing.md,
  },
});
