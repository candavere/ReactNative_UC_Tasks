import React from 'react';
import ProfileForm from '../components/ProfileForm';
import { useUser } from '../context/UserContext';

export default function EditProfileScreen({ navigation }) {
  const { updateUser } = useUser();

  async function handleSave(profileData) {
    await updateUser(profileData);
    navigation.goBack();
  }

  return (
    <ProfileForm
      submitLabel="Save Changes"
      onSubmit={handleSave}
      testID="edit-profile-screen"
    />
  );
}
