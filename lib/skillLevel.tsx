import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SkillLevel = 'beginner' | 'intermediate' | 'expert';

const SKILL_KEY = '@fishwiz_skill_level';

interface SkillLevelStore {
  skillLevel: SkillLevel;
  setSkillLevel: (level: SkillLevel) => Promise<void>;
}

const SkillLevelContext = createContext<SkillLevelStore>({
  skillLevel: 'beginner',
  setSkillLevel: async () => {},
});

export function SkillLevelProvider({ children }: { children: React.ReactNode }) {
  const [skillLevel, setSkillLevelState] = useState<SkillLevel>('beginner');

  useEffect(() => {
    AsyncStorage.getItem(SKILL_KEY).then((val) => {
      if (val === 'beginner' || val === 'intermediate' || val === 'expert') {
        setSkillLevelState(val);
      }
    });
  }, []);

  async function setSkillLevel(level: SkillLevel) {
    setSkillLevelState(level);
    await AsyncStorage.setItem(SKILL_KEY, level);
  }

  return (
    <SkillLevelContext.Provider value={{ skillLevel, setSkillLevel }}>
      {children}
    </SkillLevelContext.Provider>
  );
}

export function useSkillLevel() {
  return useContext(SkillLevelContext);
}
