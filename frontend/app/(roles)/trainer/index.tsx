import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi, TrainerAvailability, TrainerSession } from '@/lib/trainer-api';
import { bookingApi } from '@/lib/booking-api';
import { AppColors } from '@/constants/theme';
import {
  ActionButton,
  InfoPill,
  ListRow,
  PrimaryWideButton,
  SectionHeader,
  StatCard,
} from '@/components/ui/trainer-dashboard';

type TrainerProfile = {
  name?: string;
  specialization?: string;
};

type TrainerMember = {
  _id: string;
  name?: string;
  email?: string;
  points?: number;
  createdAt?: string;
};

type LeaderboardEntry = {
  rank: number;
  id: string;
  name: string;
  email: string;
  points: number;
};

const toMinutes = (timeValue: string) => {
  const [h, m] = String(timeValue || '').split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  return h * 60 + m;
};

const pad = (value: number) => String(value).padStart(2, '0');
const toLocalDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const getDayName = (date: Date) =>
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getDay()];

const monthLabel = (year: number, month: number) =>
  new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'short' });

type GrowthPoint = {
  label: string;
  value: number;
};

const GrowthLineChart = ({ points }: { points: GrowthPoint[] }) => {
  const width = 100;
  const height = 52;
  const max = Math.max(1, ...points.map((point) => point.value));
  const safeCount = Math.max(1, points.length - 1);

  const normalized = points.map((point, index) => {
    const x = (index / safeCount) * width;
    const y = height - (point.value / max) * height;
    return { ...point, x, y };
  });

  return (
    <View style={styles.growthChartWrap}>
      <View style={styles.growthChartGrid} />
      {normalized.map((point, index) => {
        if (index === 0) return null;
        const prev = normalized[index - 1];
        const dx = point.x - prev.x;
        const dy = point.y - prev.y;
        const length = Math.sqrt(dx * dx + dy * dy) || 1;
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

        return (
          <View
            key={`growth-line-${point.label}`}
            style={[
              styles.growthLine,
              {
                left: prev.x,
                top: prev.y,
                width: length,
                transform: [{ translateY: -1 }, { rotate: `${angle}deg` }],
              },
            ]}
          />
        );
      })}

      {normalized.map((point) => (
        <View
          key={`growth-dot-${point.label}`}
          style={[
            styles.growthDot,
            {
              left: point.x - 4,
              top: point.y - 4,
            },
          ]}
        />
      ))}

      <View style={styles.growthLabelsRow}>
        {normalized.map((point) => (
          <Text key={`growth-label-${point.label}`} style={styles.growthLabel}>
            {point.label}
          </Text>
        ))}
      </View>
    </View>
  );
};

export default function TrainerDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<TrainerProfile | null>(null);
  const [sessions, setSessions] = useState<TrainerSession[]>([]);
  const [members, setMembers] = useState<TrainerMember[]>([]);
  const [availability, setAvailability] = useState<TrainerAvailability | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [bookingCount, setBookingCount] = useState(0);
  const [now, setNow] = useState(() => new Date());

  const getLiveStatus = (session: TrainerSession) => {
    if (session.status === 'cancelled' || session.status === 'completed') return session.status;

    const start = toMinutes(session.startTime);
    const end = toMinutes(session.endTime);
    if (start === null || end === null) return session.status || 'scheduled';

    const current = now.getHours() * 60 + now.getMinutes();
    if (current < start) return 'upcoming';
    if (current >= end) return 'completed';
    return 'ongoing';
  };

  const visibleTodaySessions = useMemo(
    () => sessions.filter((session) => getLiveStatus(session) !== 'completed'),
    [sessions, now]
  );

  const todayAvailabilityText = useMemo(() => {
    const dayName = getDayName(now);
    const day = availability?.days?.find((d) => d.day === dayName);
    if (!day || !day.isAvailable) {
      return `${dayName}: Off`;
    }
    return `${day.startTime} - ${day.endTime}`;
  }, [availability, now]);

  const memberGrowthTrend = useMemo(() => {
    const monthBuckets = new Map<string, number>();
    const today = new Date();

    for (let i = 5; i >= 0; i -= 1) {
      const dt = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`;
      monthBuckets.set(key, 0);
    }

    members.forEach((member) => {
      if (!member.createdAt) return;
      const created = new Date(member.createdAt);
      if (Number.isNaN(created.getTime())) return;
      const key = `${created.getFullYear()}-${pad(created.getMonth() + 1)}`;
      if (monthBuckets.has(key)) {
        monthBuckets.set(key, (monthBuckets.get(key) || 0) + 1);
      }
    });

    return Array.from(monthBuckets.entries()).map(([key, value]) => {
      const [year, month] = key.split('-').map(Number);
      return {
        label: monthLabel(year, month),
        value,
      };
    });
  }, [members]);

  const memberGrowthDelta = useMemo(() => {
    if (memberGrowthTrend.length < 2) return 0;
    const previous = memberGrowthTrend[memberGrowthTrend.length - 2]?.value || 0;
    const current = memberGrowthTrend[memberGrowthTrend.length - 1]?.value || 0;
    return current - previous;
  }, [memberGrowthTrend]);

  const loadRealtimeData = async (token: string) => {
    const today = toLocalDate(new Date());
    const [sessionsData, notificationData, bookingsData] = await Promise.all([
      trainerApi.listSessions(today, token),
      trainerApi.getNotifications(token),
      bookingApi.getTrainerBookings(token, {}),
    ]);

    setSessions(sessionsData || []);
    setNotificationCount(notificationData.unreadCount || 0);
    // Count pending and confirmed bookings
    const pendingCount = (bookingsData?.bookings || []).filter(
      (b: any) => b.status === 'pending' || b.status === 'confirmed'
    ).length;
    setBookingCount(pendingCount);
  };

  const loadDashboardData = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) {
        Alert.alert('Error', 'Not authenticated');
        router.push('/login');
        return;
      }

      const today = toLocalDate(new Date());
      const [profileData, sessionsData, membersData, availabilityData, leaderboardData, notificationData, bookingsData] = await Promise.all([
        trainerApi.getProfile(authState.token),
        trainerApi.listSessions(today, authState.token),
        trainerApi.listMembers(authState.token),
        trainerApi.getSchedules(authState.token),
        trainerApi.getLeaderboard('daily', authState.token),
        trainerApi.getNotifications(authState.token),
        bookingApi.getTrainerBookings(authState.token, {}),
      ]);

      setProfile(profileData || null);
      setSessions(sessionsData || []);
      setMembers(membersData || []);
      setAvailability(availabilityData || null);
      setLeaderboard((leaderboardData?.leaderboard || []) as LeaderboardEntry[]);
      setNotificationCount(notificationData.unreadCount || 0);
      
      // Count pending and confirmed bookings
      const pendingCount = (bookingsData?.bookings || []).filter(
        (b: any) => b.status === 'pending' || b.status === 'confirmed'
      ).length;
      setBookingCount(pendingCount);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load dashboard data';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      const authState = getAuthState();
      if (!authState?.token) return undefined;
      loadRealtimeData(authState.token).catch(() => {});
      return undefined;
    }, [])
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
      const authState = getAuthState();
      if (!authState?.token) return;
      loadRealtimeData(authState.token).catch(() => {});
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    const authState = getAuthState();
    authState.token = null;
    authState.user = null;
    router.push('/login');
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={AppColors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) }]}>
        <View>
          <Text style={styles.greeting}>Good Morning</Text>
          <Text style={styles.name}>{profile?.name || 'Trainer'}</Text>
          <Text style={styles.roleMeta}>{profile?.specialization || 'Fitness Coach'}</Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.iconButton} onPress={() => router.push('/(roles)/trainer/notifications')}>
            <Text style={styles.iconText}>🔔</Text>
            {notificationCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{notificationCount > 9 ? '9+' : notificationCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity style={[styles.iconButton, styles.logoutButton]} onPress={handleLogout}>
            <MaterialCommunityIcons name="logout" size={20} color={AppColors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.sectionWrap}>
        <View style={styles.statsGrid}>
          <StatCard value={visibleTodaySessions.length} label="Today Sessions" bg="#dbeafe" icon="⏱" />
          <StatCard value={members.length} label="Assigned Members" bg="#fce7f3" icon="👥" />
        </View>
      </View>

      <View style={styles.sectionWrap}>
        <View style={[styles.dataPanel, styles.leaderboardPanel]}>
          <SectionHeader title="Leader Board" actionText="Open" onActionPress={() => router.push('/(roles)/trainer/leaderboard')} />
          <FlatList
            scrollEnabled={false}
            data={leaderboard.slice(0, 3)}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <LinearGradient
                colors={item.rank === 1 ? ['#fff7e6', '#ffe7b8'] : item.rank === 2 ? ['#f6f8ff', '#e8ecff'] : ['#f8f3ff', '#ecdfff']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.memberGradientCard}
              >
                <View style={styles.memberLeft}>
                  <View style={styles.rankPill}>
                    <Text style={styles.rankPillText}>#{item.rank}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberCardName}>{item.name}</Text>
                    <Text style={styles.memberCardEmail}>{item.email}</Text>
                  </View>
                </View>
                <View style={styles.memberPointsPill}>
                  <MaterialCommunityIcons name="trophy" size={13} color="#f59e0b" />
                  <Text style={styles.memberPointsText}>{item.points}</Text>
                </View>
              </LinearGradient>
            )}
            ListEmptyComponent={<Text style={styles.smallMuted}>Leaderboard is empty.</Text>}
          />
        </View>
      </View>

      <View style={styles.sectionWrap}>
        <SectionHeader title="Quick Actions" />
        <View style={styles.actionGrid}>
          <View style={styles.actionGridItem}>
            <ActionButton
              icon="⚡"
              label="Schedule"
              onPress={() => router.push('/(roles)/trainer/schedule-session')}
              colors={['#0f172a', '#2563eb']}
            />
          </View>
          <View style={styles.actionGridItem}>
            <ActionButton
              icon="🏆"
              label="Leader Board"
              onPress={() => router.push('/(roles)/trainer/leaderboard')}
              colors={['#7c2d12', '#f59e0b']}
            />
          </View>
          <View style={styles.actionGridItem}>
            <ActionButton
              icon="📊"
              label="Analytics"
              onPress={() => router.push('/(roles)/trainer/analytics' as any)}
              colors={['#1f2937', '#8b5cf6']}
            />
          </View>
        </View>
        <View style={styles.actionGridSecondRow}>
          <View style={styles.actionGridItem}>
            <TouchableOpacity style={styles.featureTileOuter} onPress={() => router.push('/(roles)/trainer/bookings')} activeOpacity={0.92}>
              <LinearGradient
                colors={['#0f4c5c', '#38bdf8']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.featureTile}
              >
                <View style={styles.featureTileTopRow}>
                  <View style={styles.featureTileIconWrap}>
                    <Text style={styles.actionButtonIcon}>🏷</Text>
                  </View>
                  {bookingCount > 0 && (
                    <View style={styles.bookingBadge}>
                      <Text style={styles.bookingBadgeText}>{bookingCount > 9 ? '9+' : bookingCount}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.featureTileTitle}>Bookings</Text>
                <Text style={styles.featureTileSubtitle}>Member booking requests</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <View style={styles.actionGridItem}>
            <TouchableOpacity style={styles.featureTileOuter} onPress={() => router.push('/(roles)/trainer/sessions')} activeOpacity={0.92}>
              <LinearGradient
                colors={['#1e40af', '#3b82f6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.featureTile}
              >
                <View style={styles.featureTileTopRow}>
                  <View style={styles.featureTileIconWrap}>
                    <Text style={styles.actionButtonIcon}>🎓</Text>
                  </View>
                </View>
                <Text style={styles.featureTileTitle}>My Sessions</Text>
                <Text style={styles.featureTileSubtitle}>Your created sessions</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.sectionWrap}>
        <SectionHeader title="Today's Availability" />
        <View style={styles.availabilityRow}>
          <View style={{ flex: 1 }}>
            <InfoPill text={todayAvailabilityText} />
          </View>
          <View style={{ flex: 1 }}>
            <PrimaryWideButton text="Edit Schedule" onPress={() => router.push('/(roles)/trainer/manage-schedules')} color="#2563eb" textColor="#ffffff" />
          </View>
        </View>
      </View>

      <View style={styles.sectionWrap}>
        <SectionHeader title="Today's Sessions" actionText="View All" onActionPress={() => router.push('/(roles)/trainer/sessions')} />
        {visibleTodaySessions.length > 0 ? (
          <FlatList
            scrollEnabled={false}
            data={visibleTodaySessions.slice(0, 3)}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ListRow
                title={item.name}
                subtitle={`${item.startTime} - ${item.endTime}  •  ${item.memberIds?.length || 0} members`}
                rightText={getLiveStatus(item).toUpperCase()}
              />
            )}
          />
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No active sessions for today</Text>
            <PrimaryWideButton text="Schedule Session" onPress={() => router.push('/(roles)/trainer/schedule-session')} />
          </View>
        )}
      </View>

      <View style={styles.sectionWrap}>
        <View style={[styles.dataPanel, styles.membersPanel]}>
          <SectionHeader title="Assigned Members" actionText="View All" onActionPress={() => router.push('/(roles)/trainer/members')} />
          <FlatList
            scrollEnabled={false}
            data={members.slice(0, 4)}
            keyExtractor={(item) => item._id}
            renderItem={({ item, index }) => (
              <LinearGradient
                colors={index % 2 === 0 ? ['#ffffff', '#edf8f1'] : ['#ffffff', '#eef5ff']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.memberGradientCard}
              >
                <View style={styles.memberLeft}>
                  <View style={styles.memberAvatarMini}>
                    <Text style={styles.memberAvatarMiniText}>{(item.name || 'M').charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberCardName}>{item.name || 'Member'}</Text>
                    <Text style={styles.memberCardEmail}>{item.email || ''}</Text>
                  </View>
                </View>
                <View style={styles.memberPointsPill}>
                  <MaterialCommunityIcons name="star-circle" size={14} color="#f59e0b" />
                  <Text style={styles.memberPointsText}>{item.points || 0}</Text>
                </View>
              </LinearGradient>
            )}
            ListEmptyComponent={<Text style={styles.smallMuted}>No assigned members yet.</Text>}
          />
        </View>
      </View>

      <View style={styles.sectionWrap}>
        <PrimaryWideButton text="Create Slots" onPress={() => router.push('/(roles)/trainer/slot-management')} color="#e7f6ff" textColor="#075985" />
      </View>

      <View style={styles.sectionWrap}>
        <PrimaryWideButton text="Request Leave" onPress={() => router.push('/(roles)/trainer/request-leave')} color="#f5ffe9" textColor="#d02020" />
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
    backgroundColor: '#f2f3f5',
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  greeting: {
    fontSize: 14,
    color: '#4f5a63',
    fontWeight: '500',
  },
  name: {
    marginTop: 2,
    fontSize: 40,
    lineHeight: 44,
    fontWeight: '900',
    color: '#1e2a32',
  },
  roleMeta: {
    marginTop: 4,
    fontSize: 12,
    color: '#6f7880',
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#dde3e7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: {
    fontSize: 20,
  },
  logoutButton: {
    backgroundColor: '#ffe8e8',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 10,
    backgroundColor: '#ff3b30',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  sectionWrap: {
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  growthPanel: {
    marginTop: 14,
    borderRadius: 18,
    padding: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e6ebf1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  growthPanelHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  growthPanelTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#17212b',
  },
  growthPanelSubtitle: {
    marginTop: 3,
    fontSize: 12,
    color: '#64707a',
    fontWeight: '600',
  },
  growthDeltaPill: {
    minWidth: 52,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  growthDeltaPositive: {
    backgroundColor: '#e8f8ef',
  },
  growthDeltaNegative: {
    backgroundColor: '#feecec',
  },
  growthDeltaText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
  },
  growthChartCard: {
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#edf1f5',
    padding: 12,
  },
  growthChartWrap: {
    height: 110,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  growthChartGrid: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderColor: 'transparent',
    opacity: 1,
    borderStyle: 'solid',
  },
  growthLine: {
    position: 'absolute',
    height: 3,
    borderRadius: 999,
    backgroundColor: '#ff8c42',
  },
  growthDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ff8c42',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  growthLabelsRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  growthLabel: {
    fontSize: 10,
    color: '#65707a',
    fontWeight: '700',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginHorizontal: -6,
  },
  actionGridSecondRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
    marginHorizontal: -6,
  },
  actionGridItem: {
    flexGrow: 1,
    minWidth: 120,
    marginHorizontal: 6,
    marginBottom: 12,
  },
  actionButton: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e7e7e7',
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonContent: {
    alignItems: 'center',
    gap: 6,
  },
  actionButtonIcon: {
    fontSize: 28,
  },
  actionButtonLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2b33',
  },
  featureTileOuter: {
    flex: 1,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 7,
  },
  featureTile: {
    minHeight: 128,
    borderRadius: 20,
    padding: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  featureTileTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  featureTileIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  featureTileTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 6,
  },
  featureTileSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
    marginTop: 4,
  },
  bookingBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#f39c12',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  bookingBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  availabilityRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  emptyCard: {
    borderRadius: 14,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e7e7e7',
    padding: 14,
    gap: 12,
  },
  emptyText: {
    color: '#63707a',
    fontSize: 13,
    fontWeight: '600',
  },
  smallMuted: {
    color: '#7f8b95',
    fontSize: 13,
  },
  dataPanel: {
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
  },
  membersPanel: {
    backgroundColor: '#f3faf6',
    borderColor: '#d9efe3',
  },
  leaderboardPanel: {
    backgroundColor: '#f7f4ff',
    borderColor: '#e7defb',
  },
  memberGradientCard: {
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e6ebf1',
    marginBottom: 10,
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  memberAvatarMini: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#0f6f4f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarMiniText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  memberCardName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#15242d',
  },
  memberCardEmail: {
    marginTop: 1,
    fontSize: 12,
    color: '#5f6b75',
  },
  memberPointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: '#e7e7e7',
  },
  memberPointsText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1f2b33',
  },
  rankPill: {
    minWidth: 42,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1f2b33',
  },
});
