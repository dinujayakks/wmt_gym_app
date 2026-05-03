import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getAuthState } from '@/lib/auth-state';
import { getTrainerAnalytics, getMembers, type TrainerAnalytics, type MemberSummary } from '@/lib/member-plans-api';
import { AppColors } from '@/constants/theme';

function StatTile({ label, value, icon, color }: { label: string; value: string | number; icon: string; color: string }) {
  return (
    <View style={[styles.tile, { borderLeftColor: color }]}>
      <MaterialCommunityIcons name={icon as any} size={22} color={color} />
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function MemberRow({ member, onPress }: { member: MemberSummary; onPress: () => void }) {
  const statusColor = member.membershipStatus === 'active' ? AppColors.primary
    : member.membershipStatus === 'trial' ? '#f39c12' : '#999';
  return (
    <TouchableOpacity style={styles.memberRow} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.memberAvatar}>
        <Text style={styles.memberEmoji}>{member.avatarEmoji || '🏃'}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.memberName}>{member.fullName || '—'}</Text>
        <Text style={styles.memberEmail} numberOfLines={1}>{member.email || '—'}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <View style={[styles.statusBadge, { backgroundColor: statusColor + '22' }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>{member.membershipStatus || 'active'}</Text>
        </View>
        <Text style={styles.planCount}>
          {member.workoutPlanCount ?? 0}W · {member.mealPlanCount ?? 0}M
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function GoalBar({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <View style={styles.goalRow}>
      <Text style={styles.goalLabel}>{label}</Text>
      <View style={styles.goalBarBg}>
        <View style={[styles.goalBarFill, { width: `${pct}%` as any, backgroundColor: color }]} />
      </View>
      <Text style={styles.goalCount}>{count}</Text>
    </View>
  );
}

export default function TrainerAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const authState = getAuthState();
  const token = authState?.token || '';

  const [analytics, setAnalytics] = useState<TrainerAnalytics | null>(null);
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'members'>('overview');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [a, m] = await Promise.all([getTrainerAnalytics(token), getMembers(token)]);
      setAnalytics(a);
      setMembers(m.data);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { load(); }, [load]);

  const filteredMembers = members.filter((m) => {
    const name = (m.fullName || '').toLowerCase();
    const email = (m.email || '').toLowerCase();
    const q = search.toLowerCase();
    return name.includes(q) || email.includes(q);
  });

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', paddingTop: insets.top }]}>
        <ActivityIndicator color={AppColors.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={AppColors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Member Analytics</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {(['overview', 'members'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'overview' ? 'Overview' : `Members (${members.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'overview' && analytics ? (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 20 }}>
          {/* Stat tiles */}
          <View style={styles.tilesGrid}>
            <StatTile label="Total Members" value={analytics.overview.totalMembers} icon="account-group" color={AppColors.primary} />
            <StatTile label="Active Plans" value={analytics.overview.totalPlans} icon="clipboard-list" color="#3498db" />
            <StatTile label="Engaged %" value={`${analytics.overview.engagedPercent}%`} icon="trending-up" color="#9b59b6" />
            <StatTile label="Active" value={analytics.membershipStatus.active} icon="check-circle" color={AppColors.primary} />
            <StatTile label="Trial" value={analytics.membershipStatus.trial} icon="clock-outline" color="#f39c12" />
            <StatTile label="Inactive" value={analytics.membershipStatus.inactive} icon="account-off" color="#999" />
            <StatTile label="Urgent Alerts" value={analytics.overview.urgentAlerts || 0} icon="bell-alert" color="#dc2626" />
          </View>

          {/* Plan assignment */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Plan Assignment</Text>
            <View style={styles.planRow}>
              <View style={styles.planItem}>
                <MaterialCommunityIcons name="dumbbell" size={24} color="#3498db" />
                <Text style={styles.planNum}>{analytics.planAssignment.workoutPlans}</Text>
                <Text style={styles.planLbl}>Workout Plans</Text>
              </View>
              <View style={styles.planDivider} />
              <View style={styles.planItem}>
                <MaterialCommunityIcons name="food-variant" size={24} color="#e67e22" />
                <Text style={styles.planNum}>{analytics.planAssignment.mealPlans}</Text>
                <Text style={styles.planLbl}>Meal Plans</Text>
              </View>
            </View>
          </View>


          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Workout Performance</Text>
            <View style={styles.performanceGrid}>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.workoutPerformance.totalCompletedWorkouts}</Text><Text style={styles.performanceLabel}>Completed workouts</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.workoutPerformance.totalAssignedExercises}</Text><Text style={styles.performanceLabel}>Assigned exercises</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.workoutPerformance.avgCompletionRate}%</Text><Text style={styles.performanceLabel}>Avg completion</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.workoutPerformance.avgActivityRate}%</Text><Text style={styles.performanceLabel}>Avg activity rate</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.workoutPerformance.avgAdherence || 0}%</Text><Text style={styles.performanceLabel}>Avg adherence</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.workoutPerformance.inProgressExercises || 0}</Text><Text style={styles.performanceLabel}>In progress</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.workoutPerformance.overdueExercises || 0}</Text><Text style={styles.performanceLabel}>Overdue</Text></View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Nutrition, Reviews & Equipment</Text>
            <View style={styles.performanceGrid}>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.mealPerformance?.avgAdherence || 0}%</Text><Text style={styles.performanceLabel}>Meal adherence</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.mealPerformance?.avgLast7DayAdherence || 0}%</Text><Text style={styles.performanceLabel}>Last 7 days</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.mealPerformance?.trackedMembers || 0}</Text><Text style={styles.performanceLabel}>Tracked members</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.equipmentAnalytics?.totalIssues || 0}</Text><Text style={styles.performanceLabel}>Equipment issues</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.equipmentAnalytics?.unsafeIssues || 0}</Text><Text style={styles.performanceLabel}>Unsafe reports</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue}>{analytics.reviewAnalytics?.averageRating || 0}</Text><Text style={styles.performanceLabel}>Avg review rating</Text></View>
              <View style={styles.performanceCard}><Text style={styles.performanceValue} numberOfLines={1}>{analytics.reviewAnalytics?.topCategory || 'General'}</Text><Text style={styles.performanceLabel}>Top review topic</Text></View>
            </View>
          </View>

          {analytics.trainerAlerts?.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Proactive Trainer Alerts</Text>
              <Text style={styles.needsDesc}>Members who need intervention based on workout, meal or pain signals.</Text>
              {analytics.trainerAlerts.slice(0, 8).map((alert, index) => {
                const color = alert.severity === 'high' ? '#dc2626' : alert.severity === 'medium' ? '#f59e0b' : AppColors.primary;
                return (
                  <View key={`${alert.memberId}-${alert.type}-${index}`} style={styles.alertRow}>
                    <View style={[styles.alertDot, { backgroundColor: color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.topName}>{alert.title} · {alert.memberName}</Text>
                      <Text style={styles.topGoal}>{alert.message}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: `${color}22` }]}>
                      <Text style={[styles.statusText, { color }]}>{alert.severity}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.section}><Text style={styles.sectionTitle}>Proactive Trainer Alerts</Text><Text style={styles.emptyHint}>No urgent alerts right now. Keep monitoring member adherence and recovery.</Text></View>
          )}

          {analytics.maintenancePredictions?.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Equipment Maintenance Prediction</Text>
              <Text style={styles.needsDesc}>Higher risk scores should be checked first to reduce downtime.</Text>
              {analytics.maintenancePredictions.slice(0, 6).map((item) => {
                const color = item.maintenanceRiskScore >= 75 ? '#dc2626' : item.maintenanceRiskScore >= 50 ? '#f59e0b' : item.maintenanceRiskScore >= 30 ? '#2563eb' : AppColors.primary;
                return (
                  <View key={item.equipmentId} style={styles.mealInsightRow}>
                    <Text style={styles.topEmoji}>🏋️</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.topName}>{item.name}</Text>
                      <Text style={styles.topGoal}>{item.location || item.maintenanceStatus}</Text>
                      <Text style={styles.topGoal}>Risk {item.maintenanceRiskScore} · sessions {item.usageCount} · open issues {item.openIssueCount} · {item.recommendedAction}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: `${color}22` }]}>
                      <Text style={[styles.statusText, { color }]}>{item.maintenanceRiskScore}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.section}><Text style={styles.sectionTitle}>Equipment Maintenance Prediction</Text><Text style={styles.emptyHint}>No equipment risks need immediate attention right now.</Text></View>
          )}

          {/* Goal breakdown */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Member Goals</Text>
            {Object.entries(analytics.goalBreakdown).map(([goal, count]) => (
              <GoalBar
                key={goal}
                label={goal}
                count={count}
                total={analytics.overview.totalMembers}
                color={goal === 'Weight Loss' ? '#e74c3c' : goal === 'Muscle Gain' ? '#3498db' : AppColors.primary}
              />
            ))}
          </View>


          {analytics.memberMealInsights?.length > 0 && (
            <View style={styles.section}>
              <View style={styles.mealSectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>Meal Adherence by Member</Text>
                  <Text style={styles.needsDesc}>Lowest recent adherence first so trainers can intervene quickly.</Text>
                </View>
                <View style={styles.miniBadge}><Text style={styles.miniBadgeText}>{analytics.memberMealInsights.length} tracked</Text></View>
              </View>
              {analytics.memberMealInsights.slice(0, 8).map((m) => {
                const statusColor = m.status === 'on_track' ? AppColors.primary : m.status === 'needs_attention' ? AppColors.error : '#f59e0b';
                const statusLabel = m.status === 'on_track' ? 'On track' : m.status === 'needs_attention' ? 'Needs attention' : 'Watch';
                return (
                  <View key={m._id} style={styles.mealInsightRow}>
                    <Text style={styles.topEmoji}>{m.avatarEmoji || '🍽️'}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.topName}>{m.fullName}</Text>
                      <Text style={styles.topGoal}>{m.latestMealPlanName || m.goal}</Text>
                      <Text style={styles.topGoal}>7-day: {m.last7DayMealAdherence || 0}% · overall: {m.avgMealAdherence || 0}% · days: {m.recentTrackedMealDays || 0}/{m.trackedMealDays || 0}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <View style={[styles.statusBadge, { backgroundColor: `${statusColor}22` }]}>
                        <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
                      </View>
                      <Text style={styles.topPlans}>{m.mealCount || 0} plans</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Top members */}
          {analytics.topMembers.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Top Engaged Members</Text>
              {analytics.topMembers.map((m, i) => (
                <View key={m._id} style={styles.topRow}>
                  <Text style={styles.topRank}>#{i + 1}</Text>
                  <Text style={styles.topEmoji}>{m.avatarEmoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.topName}>{m.fullName}</Text>
                    <Text style={styles.topGoal}>{m.goal}</Text>
                  </View>
                  <Text style={styles.topPlans}>{m.completionRate || 0}% done · {m.activityRate || 0}% active · {m.avgAdherence || 0}% workout · {m.avgMealAdherence || 0}% meal</Text>
                </View>
              ))}
            </View>
          )}

          {/* Needs attention */}
          {analytics.needsAttention.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: AppColors.error }]}>
                ⚠ Needs Attention ({analytics.needsAttention.length})
              </Text>
              <Text style={styles.needsDesc}>Members with no plans, overdue workouts, low activity, or weak recent meal adherence.</Text>
              {analytics.needsAttention.slice(0, 5).map((m) => (
                <View key={m._id} style={styles.needsRow}>
                  <Text style={styles.topEmoji}>{m.avatarEmoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.topName}>{m.fullName}</Text>
                    <Text style={styles.topGoal}>{m.goal}</Text>
                    <Text style={styles.topGoal}>Overdue: {m.exerciseStatusBreakdown?.overdue || 0} · In progress: {m.exerciseStatusBreakdown?.in_progress || 0}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: AppColors.dangerLight }]}>
                    <Text style={[styles.statusText, { color: AppColors.error }]}>{(m.exerciseStatusBreakdown?.overdue || 0) > 0 ? 'Overdue' : 'No Plans'}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(m) => m._id}
          renderItem={({ item }) => (
            <MemberRow
              member={item}
              onPress={() => router.push({ pathname: '/(roles)/trainer/member-profile', params: { memberId: item._id } })}
            />
          )}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: insets.bottom + 20 }}
          ListHeaderComponent={
            <Text style={styles.memberListTitle}>{filteredMembers.length} members</Text>
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No members found.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: AppColors.neutralMedium,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  tabBar: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: AppColors.neutralMedium,
  },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 2, borderBottomColor: AppColors.primary },
  tabText: { fontSize: 14, color: AppColors.textMuted, fontWeight: '600' },
  tabTextActive: { color: AppColors.primary },
  tilesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flex: 1, minWidth: '45%', backgroundColor: '#fff', borderRadius: 14,
    padding: 14, borderLeftWidth: 4, alignItems: 'flex-start', gap: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
  },
  tileValue: { fontSize: 24, fontWeight: '800', color: AppColors.text },
  tileLabel: { fontSize: 12, color: AppColors.textMuted },
  section: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 1,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: AppColors.text, marginBottom: 12 },
  planRow: { flexDirection: 'row', alignItems: 'center' },
  planItem: { flex: 1, alignItems: 'center', gap: 6 },
  planNum: { fontSize: 28, fontWeight: '800', color: AppColors.text },
  planLbl: { fontSize: 12, color: AppColors.textMuted },
  planDivider: { width: 1, height: 50, backgroundColor: AppColors.neutralMedium },
  performanceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  performanceCard: {
    width: '48%',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  performanceValue: { fontSize: 22, fontWeight: '800', color: AppColors.text },
  performanceLabel: { fontSize: 12, color: AppColors.textMuted, marginTop: 4 },
  mealSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  miniBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: AppColors.primaryLight },
  miniBadgeText: { fontSize: 11, fontWeight: '700', color: AppColors.primaryDark },
  mealInsightRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#eef2f7' },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  goalLabel: { width: 100, fontSize: 13, color: AppColors.textSecondary },
  goalBarBg: { flex: 1, height: 8, backgroundColor: AppColors.neutralMedium, borderRadius: 4 },
  goalBarFill: { height: 8, borderRadius: 4 },
  goalCount: { width: 24, fontSize: 13, color: AppColors.text, fontWeight: '700', textAlign: 'right' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  topRank: { fontSize: 13, fontWeight: '800', color: AppColors.textMuted, width: 20 },
  topEmoji: { fontSize: 22 },
  topName: { fontSize: 14, fontWeight: '700', color: AppColors.text },
  topGoal: { fontSize: 12, color: AppColors.textMuted },
  topPlans: { fontSize: 13, fontWeight: '700', color: AppColors.primary },
  needsDesc: { fontSize: 12, color: AppColors.textMuted, marginBottom: 10 },
  needsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  memberRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff', borderRadius: 14, padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
  },
  memberAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: AppColors.primaryLight, justifyContent: 'center', alignItems: 'center',
  },
  memberEmoji: { fontSize: 22 },
  memberName: { fontSize: 15, fontWeight: '700', color: AppColors.text },
  memberEmail: { fontSize: 12, color: AppColors.textMuted },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  statusText: { fontSize: 11, fontWeight: '700' },
  planCount: { fontSize: 11, color: AppColors.textMuted },
  memberListTitle: { fontSize: 13, color: AppColors.textMuted, marginBottom: 8, fontWeight: '600' },
  emptyText: { textAlign: 'center', color: AppColors.textMuted, marginTop: 40 },
});
