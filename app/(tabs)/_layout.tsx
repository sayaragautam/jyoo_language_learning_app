import { Tabs } from 'expo-router';
import React from 'react';

import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { CustomTabBar } from '../../components/CustomTabBar';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  
  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
          headerShown: false,
        }}
        tabBar={(props) => <CustomTabBar {...props} />}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Learn',
          }}
        />
        <Tabs.Screen
          name="games"
          options={{
            title: 'Practice',
          }}
        />
        <Tabs.Screen
          name="leaderboard"
          options={{
            title: 'League',
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
          }}
        />
      </Tabs>
    </>
  );
}
