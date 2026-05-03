import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { getAuthState } from '@/lib/auth-state';
import { memberApi, type MemberSession } from '@/lib/member-api';
import { AppColors } from '@/constants/theme';
import { PageHeader, PrimaryWideButton, SectionHeader, SurfaceCard } from '@/components/ui/trainer-dashboard';

const todayKey = () => new Date().toISOString().slice(0, 10);

export default function MemberSessionsPage() {
  const router = useRouter();
  const token = getAuthState().token;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sessions, setSessions] = useState<MemberSession[]>([]);
  const [joiningSessionId, setJoiningSessionId] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    if (!token) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const response = await memberApi.listSessions(token);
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
      const dateDiff = String(a.date).localeCompare(String(b.date));
      if (dateDiff !== 0) return dateDiff;
      return String(a.startTime).localeCompare(String(b.startTime));
    }),
    [sessions]
  );

  const todaySessions = orderedSessions.filter((session) => session.date === todayKey());

  const confirmParticipation = async (session: MemberSession) => {
    if (!token) return;

    try {
      setJoiningSessionId(session.id);
      await memberApi.joinSession(session.id, token);
      Alert.alert('Success', 'Participation confirmed.');
      await loadSessions();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to confirm participation';
      Alert.alert('Error', message);
    } finally {
      setJoiningSessionId(null);
    }
  };

  const renderSession = ({ item }: { item: MemberSession }) => {
    const isGroup = item.sessionType === 'group';
    const isInvited = Boolean(item.isInvited) && !Boolean(item.isBooked);
    const isBooked = Boolean(item.isBooked);
    const participationCount = Number(item.memberCount || 0);

    return (
      <SurfaceCard>
        <View style={styles.cardRow}>
          <View style={styles.iconWrap}>
            <MaterialCommunityIcons
              name={isGroup ? 'account-group' : 'account'}
              size={18}
              color="#0369a1"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sessionName}>{item.name}</Text>
            <Text style={styles.sessionMeta}>{item.trainerName || 'Trainer'} • {item.date}</Text>
            <Text style={styles.sessionMeta}>{item.startTime} - {item.endTime}</Text>
            <Text style={styles.sessionMeta}>{isGroup ? 'Group session' : '1v1 session'}</Text>
            {isGroup ? (
              <Text style={styles.sessionMeta}>
                {participationCount} participant{participationCount === 1 ? '' : 's'} joined
              </Text>
            ) : null}
          </View>
          <View style={[styles.statusPill, isBooked ? styles.statusPillBooked : isInvited ? styles.statusPillInvited : styles.statusPillNeutral]}>
            <Text style={styles.statusText}>
              {isBooked ? 'BOOKED' : isInvited ? 'INVITED' : item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        {isInvited && isGroup ? (
          <TouchableOpacity
            style={styles.confirmButton}
            onPress={() => confirmParticipation(item)}
            disabled={joiningSessionId === item.id}
          >
            <Text style={styles.confirmButtonText}>
              {joiningSessionId === item.id ? 'CONFIRMING...' : 'CONFIRM PARTICIPATION'}
            </Text>
          </TouchableOpacity>
        ) : isBooked ? (
          <View style={styles.confirmedNote}>
            <MaterialCommunityIcons name="check-circle" size={14} color="#16a34a" />
            <Text style={styles.confirmedNoteText}>Participation confirmed.</Text>
          </View>
        ) : null}
      </SurfaceCard>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <PageHeader title="Sessions" subtitle="Trainer-created sessions" onBack={() => (router.canGoBack() ? router.back() : router.replace('/(roles)/member'))} />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={AppColors.primary} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentWrap} showsVerticalScrollIndicator={false}>
      <PageHeader title="Sessions" subtitle="Trainer-created sessions" onBack={() => (router.canGoBack() ? router.back() : router.replace('/(roles)/member'))} />

      <View style={styles.innerWrap}>
        <SurfaceCard>
          <Text style={styles.heroLabel}>Overview</Text>
          <Text style={styles.heroTitle}>{orderedSessions.length} upcoming sessions</Text>
          <Text style={styles.heroSubtitle}>{todaySessions.length} session{todaySessions.length === 1 ? '' : 's'} today</Text>

          <View style={{ marginTop: 12 }}>
            <PrimaryWideButton
              text="GO TO MY BOOKINGS"
              onPress={() => router.push('/(roles)/member/my-bookings')}
              color="#2563eb"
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
            <Text style={styles.emptyText}>No trainer-created sessions available yet.</Text>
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
  iconWrap: {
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
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusPillInvited: {
    backgroundColor: '#fef3c7',
  },
  statusPillBooked: {
    backgroundColor: '#dcfce7',
  },
  statusPillNeutral: {
    backgroundColor: '#e2e8f0',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#0f172a',
  },
  confirmButton: {
    marginTop: 12,
    backgroundColor: AppColors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  confirmedNote: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  confirmedNoteText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#16a34a',
  },
});