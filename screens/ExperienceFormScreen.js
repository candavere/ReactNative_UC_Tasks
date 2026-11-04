import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import FormBanner from '../components/FormBanner';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import Screen from '../components/Screen';
import { createExperience, updateExperience } from '../api/experiencesApi';
import { useVault } from '../context/VaultContext';

export default function ExperienceFormScreen({ navigation }) {
  const route = useRoute();
  const existing = route.params?.experience || null;
  const { refreshSaved } = useVault();
  const [title, setTitle] = useState(existing?.title || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [category, setCategory] = useState(existing?.category || '');
  const [location, setLocation] = useState(existing?.location || '');
  const [budget, setBudget] = useState(existing ? String(existing.budget) : '');
  const [availableTime, setAvailableTime] = useState(existing?.availableTime || '');
  const [imageUrl, setImageUrl] = useState(existing?.image || '');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  function getTitleError(value) {
    return value.trim() === '' ? 'Title is required.' : '';
  }

  function getCategoryError(value) {
    return value.trim() === '' ? 'Category is required.' : '';
  }

  function getLocationError(value) {
    return value.trim() === '' ? 'Location is required.' : '';
  }

  function getBudgetError(value) {
    const number = Number(value);
    if (value.trim() === '' || !Number.isFinite(number) || number <= 0) {
      return 'Budget must be a number above 0.';
    }
    return '';
  }

  function getAvailableTimeError(value) {
    return value.trim() === '' ? 'Available time is required.' : '';
  }

  const titleError = submitted ? getTitleError(title) : '';
  const categoryError = submitted ? getCategoryError(category) : '';
  const locationError = submitted ? getLocationError(location) : '';
  const budgetError = submitted ? getBudgetError(budget) : '';
  const availableTimeError = submitted ? getAvailableTimeError(availableTime) : '';

  function buildImage(value, cleanTitle) {
    if (value.trim() !== '') {
      return value.trim();
    }
    const slug = cleanTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return 'https://picsum.photos/seed/' + (slug || 'experience') + '/600/400';
  }

  async function handleSubmit() {
    setSubmitted(true);
    setFormError('');
    const hasErrors =
      getTitleError(title) !== '' ||
      getCategoryError(category) !== '' ||
      getLocationError(location) !== '' ||
      getBudgetError(budget) !== '' ||
      getAvailableTimeError(availableTime) !== '';
    if (hasErrors) {
      return;
    }
    setSaving(true);
    try {
      const cleanTitle = title.trim();
      const data = {
        title: cleanTitle,
        description: description.trim(),
        category: category.trim(),
        location: location.trim(),
        budget: Number(budget),
        availableTime: availableTime.trim(),
        image: buildImage(imageUrl, cleanTitle),
      };
      if (existing) {
        const updated = await updateExperience(existing.id, data);
        refreshSaved(updated);
      } else {
        await createExperience(data);
      }
      navigation.goBack();
    } catch (error) {
      setFormError("Couldn't save the experience. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <FormBanner message={formError} />
        <FormField
          label="Title"
          value={title}
          onChangeText={setTitle}
          error={titleError}
          placeholder="e.g. Sunset at Marine Drive"
          returnKeyType="next"
        />
        <FormField
          label="Description"
          value={description}
          onChangeText={setDescription}
          error={undefined}
          placeholder="A few sentences about the experience"
          tall
          multiline
          numberOfLines={3}
          returnKeyType="next"
        />
        <FormField
          label="Category"
          value={category}
          onChangeText={setCategory}
          error={categoryError}
          placeholder="e.g. Food, Nightlife, Chill, Lowkey"
          returnKeyType="next"
        />
        <FormField
          label="Location"
          value={location}
          onChangeText={setLocation}
          error={locationError}
          placeholder="e.g. Mumbai, Pune, Goa"
          returnKeyType="next"
        />
        <FormField
          label="Budget"
          value={budget}
          onChangeText={setBudget}
          error={budgetError}
          placeholder="Budget in INR (e.g. 500, 1000)"
          keyboardType="numeric"
          returnKeyType="next"
        />
        <FormField
          label="Available time"
          value={availableTime}
          onChangeText={setAvailableTime}
          error={availableTimeError}
          placeholder={'e.g. 2 hrs, Half Day'}
          returnKeyType="next"
        />
        <FormField
          label="Image URL"
          value={imageUrl}
          onChangeText={setImageUrl}
          error={undefined}
          placeholder="Leave empty for a random image"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="done"
        />
        <View style={styles.footer}>
          <PrimaryButton
            title={existing ? 'Save changes' : 'Add experience'}
            onPress={handleSubmit}
            loading={saving}
            disabled={saving}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 32,
  },
  footer: {
    marginTop: 8,
  },
});
