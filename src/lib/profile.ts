// The user's name and photo, kept on the phone only.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const PROFILE_KEY = 'heally.profile';

export type Profile = { name: string; photoUri: string | null };

const EMPTY_PROFILE: Profile = { name: '', photoUri: null };

export function useProfile() {
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);

  useEffect(() => {
    AsyncStorage.getItem(PROFILE_KEY).then((saved) => {
      if (!saved) return;
      setProfile({ ...EMPTY_PROFILE, ...JSON.parse(saved) });
    });
  }, []);

  function update(changes: Partial<Profile>) {
    setProfile((current) => {
      const next = { ...current, ...changes };
      AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(next));
      return next;
    });
  }

  return { profile, update };
}
