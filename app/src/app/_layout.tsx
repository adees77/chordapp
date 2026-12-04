import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps } from 'react';

import { colors } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Browse', icon: 'search' },
  { name: 'microphone', title: 'Listen', icon: 'mic' },
  { name: 'saved', title: 'Saved', icon: 'bookmark' },
  { name: 'dictionary', title: 'Chords', icon: 'grid' },
  { name: 'tuner', title: 'Tuner', icon: 'pulse' },
];

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
        }}
      >
        {TABS.map((t) => (
          <Tabs.Screen
            key={t.name}
            name={t.name}
            options={{
              title: t.title,
              tabBarIcon: ({ color, size }) => <Ionicons name={t.icon} color={color as string} size={size} />,
            }}
          />
        ))}
      </Tabs>
    </>
  );
}
