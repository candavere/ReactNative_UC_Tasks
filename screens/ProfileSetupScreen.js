import React from 'react';
import ProfileForm from '../components/ProfileForm';
import { useUser } from '../context/UserContext';

export default function ProfileSetupScreen({ navigation }) {
  const { updateUser } = useUser();

  async function handleComplete(profileData) {
    await updateUser(profileData, { completeSetup: true });
    navigation.replace('Tabs');
  }

  return (
    <ProfileForm
      submitLabel="Continue"
      onSubmit={handleComplete}
      testID="profile-setup-screen"
    />
  );
}
