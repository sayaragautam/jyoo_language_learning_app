import AsyncStorage from '@react-native-async-storage/async-storage';

import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePoints } from '../../contexts/PointsContext';
import { useStreak } from '../../contexts/StreakContext';
import { useCompletedLessons } from '../../hooks/useCompletedLessons';
import { useLives } from '../../hooks/useLives';
import { useOnboarding } from '../../hooks/useOnboarding';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { giveMaxLives, lives } = useLives();
  const { resetOnboarding } = useOnboarding();
  const { points } = usePoints();
  const { completedLessons } = useCompletedLessons();
  const { streak } = useStreak();
  const router = useRouter();
  // Refresh the app
  const refreshApp = async () => {
    Alert.alert(
      'Refresh App',
      'This will reset the app to its initial state and take you back to onboarding.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Refresh',
          style: 'default',
          onPress: async () => {
            try {
              // Clear all AsyncStorage
              await AsyncStorage.clear();
              
              // Reset onboarding state
              await resetOnboarding();
              
              // Reset lives to maximum
              giveMaxLives();
              
              // Navigate to root which will show onboarding due to reset state
              router.replace('/');
              
              Alert.alert(
                'App Refreshed',
                'The app has been reset to its initial state.',
                [{ text: 'OK' }]
              );
            } catch (error) {
              console.error('Failed to refresh app:', error);
              Alert.alert(
                'Error',
                'Failed to refresh the app. Please try again.',
                [{ text: 'OK' }]
              );
            }
          },
        },
      ]
    );
  };

  // Reset all storage values to default
  const resetStorage = async () => {
    Alert.alert(
      'Reset App Storage',
      'Are you sure you want to reset all app data? This will clear all progress and settings.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              // Clear all AsyncStorage
              await AsyncStorage.clear();
              
              // Restore maximum lives
              giveMaxLives();
              
              Alert.alert(
                'Storage Reset',
                'All app data has been reset successfully!',
                [{ text: 'OK' }]
              );
            } catch (error) {
              console.error('Failed to reset storage:', error);
              Alert.alert(
                'Error',
                'Failed to reset storage. Please try again.',
                [{ text: 'OK' }]
              );
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, {
      paddingTop: insets.top,
      paddingBottom: insets.bottom,
      paddingLeft: insets.left,
      paddingRight: insets.right,
    }]}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          {/* Dummy Avatar */}
          <View style={styles.avatarCircle}>
            <Text style={{ fontSize: 48 }}>👤</Text>
          </View>
          <Text style={styles.profileName}>Avignya Gautam</Text>
          <Text style={styles.profileEmail}>gautamavignya@email.com</Text>
        </View>

        {/* Stats Section */}
        <View style={styles.statsSection}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{points}</Text>
            <Text style={styles.statLabel}>Points</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{lives}</Text>
            <Text style={styles.statLabel}>Lives</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{completedLessons ? completedLessons.length - 1 : 0}</Text>
            <Text style={styles.statLabel}>Lessons
              Completed</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{streak} 🔥</Text>
            <Text style={styles.statLabel}>Streak</Text>
          </View>
        </View>

        {/* More Profile Tabs/Sections (move to top) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Edit Profile</Text>
          </Pressable>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Change Password</Text>
          </Pressable>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Language Settings</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Notifications</Text>
          </Pressable>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Theme</Text>
          </Pressable>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Privacy</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support</Text>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Help Center</Text>
          </Pressable>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Contact Us</Text>
          </Pressable>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>About</Text>
          </Pressable>
          <Pressable style={styles.menuItem}>
            <Text style={styles.menuText}>Log Out</Text>
          </Pressable>
        </View>

        {/* App Controls Section (move to bottom) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Controls</Text>
          <Pressable
            style={styles.refreshButton}
            onPress={refreshApp}
          >
            <Text style={styles.buttonText}>Refresh App</Text>
          </Pressable>
          <Text style={styles.hint}>
            This will reset the app to its initial state and take you back to onboarding.
          </Text>
          <View style={styles.divider}></View>
          <Text style={styles.sectionTitle}>App Storage</Text>
          <Pressable
            style={styles.resetButton}
            onPress={resetStorage}
          >
            <Text style={styles.buttonText}>Reset All Storage</Text>
          </Pressable>
          <Text style={styles.hint}>
            This will clear all app data including completed lessons, lives, and any other stored information.
          </Text>
        </View>

        {/* Credits at the very end of scroll */}
        <View style={styles.creditsContainer}>
          <Text style={styles.creditsText}>
            Made by Aashish Gahire and Avignya Gautam
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 20,
  },
  profileHeader: {
    alignItems: 'center',
    marginBottom: 30,
  },
  avatarCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#e0e7ef',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  profileName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'black',
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 15,
    color: '#64748b',
    marginBottom: 10,
  },
  statsSection: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 28,
    backgroundColor: '#f1f5f9',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 8,
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
  section: {
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  menuItem: {
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  menuText: {
    fontSize: 16,
    color: '#1e293b',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'black',
    marginBottom: 16,
  },
  refreshButton: {
    backgroundColor: '#2563eb',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 10,
  },
  resetButton: {
    backgroundColor: '#ef4444',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 10,
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  hint: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 10,
    marginBottom: 15,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    backgroundColor: '#cbd5e1',
    marginVertical: 20,
  },
  creditsContainer: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingVertical: 10,
  },
  creditsText: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});