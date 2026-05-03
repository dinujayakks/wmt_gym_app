import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { getAuthState } from '@/lib/auth-state';
import { trainerApi, TrainerSession } from '@/lib/trainer-api';
import { AppColors } from '@/constants/theme';
import { PageHeader, PrimaryWideButton, SectionHeader, SurfaceCard } from '@/components/ui/trainer-dashboard';

const todayKey = () => new Date().toISOString().slice(0, 10);

const formatSessionType = (session: TrainerSession) => {
  if (session.sessionType === '1v1' || session.type === 'personal') return '1v1';
  if (session.sessionType === 'group' || session.type === 'group') return 'Group';
  return 'Session';
};

export default function TrainerSessionsPage() {
  const router = useRouter();
  const token = getAuthState().token;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sessions, setSessions] = useState<TrainerSession[]>([]);

  const loadSessions = useCallback(async () => {
    if (!token) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const response = await trainerApi.listSessions(undefined, token, true);
      setSessions(Array.isArray(response) ? response : []);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load sessions';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      loadSessions();
    }, [loadSessions])
  );

  const orderedSessions = useMemo(
    () => [...sessions].sort((a, b) => {
      const dateDiff = String(b.date).localeCompare(String(a.date));
      if (dateDiff !== 0) return dateDiff;
      return String(a.startTime).localeCompare(String(b.startTime));
    }),
    [sessions]
  );

  const todaySessions = orderedSessions.filter((session) => session.date === todayKey());

  const renderSession = ({ item }: { item: TrainerSession }) => {
    const memberCount = (item.memberIds?.length || 0) + (item.singleMemberId ? 1 : 0) + (item.selectedMemberIds?.length || 0);
    const isToday = item.date === todayKey();
    const isGroup = item.sessionType === 'group' || item.type === 'group';

    return (
      <SurfaceCard>
        <View style={styles.cardRow}>
          <View style={styles.badgeWrap}>
            <MaterialCommunityIcons name={item.sessionType === '1v1' || item.type === 'personal' ? 'account' : 'account-group'} size={18} color="#0369a1" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sessionName}>{item.name}</Text>
            <Text style={styles.sessionMeta}>{item.date} • {item.startTime} - {item.endTime}</Text>
            <Text style={styles.sessionMeta}>{formatSessionType(item)}</Text>
            {isGroup ? (
              <Text style={styles.sessionMeta}>
                {memberCount} participant{memberCount === 1 ? '' : 's'}
              </Text>
            ) : (
              <Text style={styles.sessionMeta}>
                1 participant
              </Text>
            )}
            {!!item.notes && <Text style={styles.notesText} numberOfLines={2}>{item.notes}</Text>}
          </View>
          <View style={styles.statusPill}>
            <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
          </View>
        </View>
        {isToday ? (
          <View style={styles.todayPill}>
            <Text style={styles.todayPillText}>TODAY</Text>
          </View>
        ) : null}
      </SurfaceCard>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <PageHeader title="Sessions" subtitle="All trainer-created sessions" onBack={() => (router.canGoBack() ? router.back() : router.replace('/(roles)/trainer'))} />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={AppColors.primary} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentWrap} showsVerticalScrollIndicator={false}>
      <PageHeader title="Sessions" subtitle="All trainer-created sessions" onBack={() => (router.canGoBack() ? router.back() : router.replace('/(roles)/trainer'))} />

      <View style={styles.innerWrap}>
        <SurfaceCard>
          <Text style={styles.heroLabel}>Overview</Text>
          <Text style={styles.heroTitle}>{orderedSessions.length} total sessions</Text>
          <Text style={styles.heroSubtitle}>{todaySessions.length} session{todaySessions.length === 1 ? '' : 's'} today</Text>
          <View style={{ marginTop: 12 }}>
            <PrimaryWideButton
              text="VIEW CONFIRMED BOOKINGS"
              onPress={() => router.push({ pathname: '/(roles)/trainer/bookings', params: { status: 'confirmed' } } as any)}
              color="#0369a1"
              textColor="#ffffff"
            />
          </View>
        </SurfaceCard>

        <SectionHeader title="All Sessions" />
        {orderedSessions.length > 0 ? (
          <FlatList
            scrollEnabled={false}
            data={orderedSessions}
            keyExtractor={(item) => item.id}
            renderItem={renderSession}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          />
        ) : (
          <SurfaceCard>
            <Text style={styles.emptyText}>No sessions created yet.</Text>
          </SurfaceCard>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f3f5',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentWrap: {
    paddingBottom: 120,
  },
  innerWrap: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 10,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#0369a1',
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
  },
  heroSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  badgeWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  sessionMeta: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  notesText: {
    marginTop: 6,
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#eef2ff',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#1d4ed8',
  },
  todayPill: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#fef3c7',
  },
  todayPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#92400e',
  },
});