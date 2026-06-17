import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '../components/BackButton';
import { JyooMascot } from '../components/JyooMascot';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { api, JyooNotification } from '../lib/api';

function iconFor(kind: string) {
  if (kind.includes('duel')) return 'flash';
  if (kind.includes('heart')) return 'heart';
  if (kind.includes('level')) return 'trophy';
  if (kind.includes('points')) return 'star';
  return 'notifications';
}

export default function NotificationsScreen() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<JyooNotification[]>([]);
  const [smartNotifications, setSmartNotifications] = useState<JyooNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const data = await api.notifications();
      setNotifications(data.notifications || []);
      setSmartNotifications(data.smart_notifications || []);
      setUnreadCount(data.unread_count || 0);
      setLastSync(new Date());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadNotifications().catch(() => {});
      const poll = setInterval(() => loadNotifications(true).catch(() => {}), 10000);
      return () => clearInterval(poll);
    }, [loadNotifications])
  );

  const markRead = async () => {
    if (unreadCount <= 0) return;
    setUnreadCount(0);
    setNotifications((items) => items.map((item) => ({ ...item, is_read: true })));
    api.markNotificationsRead().catch(() => {});
  };

  const rows = [...notifications, ...smartNotifications];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadNotifications(true)} />}
    >
      <BackButton />
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <View style={styles.liveLine}>
            <View style={[styles.liveDot, unreadCount > 0 && styles.liveDotHot]} />
            <Text style={styles.kicker}>{lastSync ? 'live inbox' : 'notifications'}</Text>
          </View>
          <Text style={styles.title}>What changed</Text>
          <Text style={styles.subtitle}>{unreadCount > 0 ? `${unreadCount} new update${unreadCount === 1 ? '' : 's'}` : 'All caught up'}</Text>
        </View>
        <JyooMascot mood="excited" size={86} />
      </View>

      {unreadCount > 0 && (
        <Pressable style={styles.readButton} onPress={markRead}>
          <Ionicons name="checkmark-done" size={18} color={BrandColors.white} />
          <Text style={styles.readButtonText}>Mark all read</Text>
        </Pressable>
      )}

      <View style={styles.list}>
        {rows.length === 0 ? (
          <Text style={styles.empty}>No updates yet. Duels, hearts, levels, and points will land here.</Text>
        ) : (
          rows.map((item) => (
            <Pressable
              key={String(item.id)}
              style={[styles.row, !item.is_read && styles.unreadRow]}
              onPress={() => {
                markRead();
                if (item.metadata?.duel_id) router.push('/friends');
              }}
            >
              <View style={styles.iconWrap}>
                <Ionicons name={iconFor(item.kind)} size={18} color={BrandColors.ink} />
              </View>
              <View style={styles.copy}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.body}>{item.body}</Text>
              </View>
              {!item.is_read && <View style={styles.unreadDot} />}
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white },
  content: { padding: 24, paddingBottom: 42 },
  hero: { minHeight: 132, flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroCopy: { flex: 1 },
  liveLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#58CC02' },
  liveDotHot: { backgroundColor: BrandColors.coral },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 38, lineHeight: 39, marginTop: 2 },
  subtitle: { color: '#73788A', fontFamily: BrandFonts.body, fontSize: 15, marginTop: 4 },
  readButton: { height: 48, borderRadius: 18, backgroundColor: BrandColors.ink, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginBottom: 16 },
  readButtonText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 15 },
  list: { gap: 10 },
  row: { minHeight: 78, borderRadius: 20, backgroundColor: '#F6F8FA', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  unreadRow: { backgroundColor: '#FFF4CF' },
  iconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: BrandColors.white, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
  rowTitle: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 16 },
  body: { color: '#73788A', fontFamily: BrandFonts.body, fontSize: 13, lineHeight: 18, marginTop: 2 },
  unreadDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: BrandColors.coral },
  empty: { color: '#73788A', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 22 },
});
