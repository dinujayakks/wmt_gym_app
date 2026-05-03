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
import { memberApi, type MemberChallenge, type MemberChallengesDashboard } from '@/lib/member-api';
import { AppColors } from '@/constants/theme';

const EMPTY_DASHBOARD: MemberChallengesDashboard = {
  summary: {
    challengePointsEarned: 0,
    completedChallenges: 0,
    currentLeaderboardRank: null,
  },
  activeChallenges: [],
  completedChallenges: [],
  upcomingChallenges: [],
  expiredChallenges: [],
};

function ChallengeCard({
  challenge,
  onStart,
}: {
  challenge: MemberChallenge;
  onStart: () => void;
}) {
  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return '#22c55e';
      case 'medium': return '#f59e0b';
      case 'hard': return '#ef4444';
      default: return AppColors.textMuted;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return '#3b82f6';
      case 'completed': return '#22c55e';
      case 'expired': return '#6b7280';
      case 'upcoming': return '#8b5cf6';
      case 'pending-approval': return '#f59e0b';
      default: return AppColors.textMuted;
    }
  };

  const difficultyColor = getDifficultyColor(challenge.difficulty);
  const statusColor = getStatusColor(challenge.status);

  return (
    <View style={styles.challengeCard}>
      <View style={styles.challengeHeader}>
        <View style={styles.challengeTitleRow}>
          <Text style={styles.challengeTitle} numberOfLines={2}>{challenge.title}</Text>
          <View style={[styles.difficultyBadge, { backgroundColor: difficultyColor + '22' }]}>
            <Text style={[styles.difficultyText, { color: difficultyColor }]}>
              {challenge.difficulty.charAt(0).toUpperCase() + challenge.difficulty.slice(1)}
            </Text>
          </View>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: statusColor + '22' }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>
            {challenge.status === 'pending-approval' ? 'Pending Approval' :
             challenge.status.charAt(0).toUpperCase() + challenge.status.slice(1)}
          </Text>
        </View>
      </View>

      {challenge.description ? (
        <Text style={styles.challengeDescription} numberOfLines={2}>
          {challenge.description}
        </Text>
      ) : null}

      <View style={styles.challengeMeta}>
        <View style={styles.metaItem}>
          <MaterialCommunityIcons name="star" size={16} color="#f59e0b" />
          <Text style={styles.metaText}>{challenge.pointsReward} pts</Text>
        </View>
        {challenge.targetValue > 0 && (
          <View style={styles.metaItem}>
            <MaterialCommunityIcons name="target" size={16} color={AppColors.primary} />
            <Text style={styles.metaText}>
              {challenge.targetValue} {challenge.targetUnit}
            </Text>
          </View>
        )}
        {challenge.equipmentName ? (
          <View style={styles.metaItem}>
            <MaterialCommunityIcons name="dumbbell" size={16} color={AppColors.primary} />
            <Text style={styles.metaText}>{challenge.equipmentName}</Text>
          </View>
        ) : null}
      </View>

      {challenge.status === 'active' && !challenge.started && (
        <TouchableOpacity style={styles.startButton} onPress={onStart}>
          <MaterialCommunityIcons name="play" size={18} color="#fff" />
          <Text style={styles.startButtonText}>Start Challenge</Text>
        </TouchableOpacity>
      )}

      {challenge.status === 'active' && challenge.started && challenge.progressPercent > 0 && (
        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Progress</Text>
            <Text style={styles.progressPercent}>{challenge.progressPercent}%</Text>
          </View>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${Math.min(100, challenge.progressPercent)}%` }]} />
          </View>
          <Text style={styles.progressDetail}>
            {challenge.progressValue} / {challenge.targetValue} {challenge.targetUnit}
            {challenge.challengeType === 'daily' && ` (${challenge.progressDays} days)`}
          </Text>
        </View>
      )}

      {challenge.completedAt && (
        <View style={styles.completedInfo}>
          <MaterialCommunityIcons name="check-circle" size={14} color="#22c55e" />
          <Text style={styles.completedText}>
            Completed {new Date(challenge.completedAt).toLocaleDateString()}
          </Text>
        </View>
      )}
    </View>
  );
}

function SummaryCard({ summary }: { summary: MemberChallengesDashboard['summary'] }) {
  return (
    <View style={styles.summaryCard}>
      <View style={styles.summaryItem}>
        <MaterialCommunityIcons name="trophy" size={24} color="#f59e0b" />
        <Text style={styles.summaryValue}>{summary.challengePointsEarned}</Text>
        <Text style={styles.summaryLabel}>Points Earned</Text>
      </View>
      <View style={styles.summaryDivider} />
      <View style={styles.summaryItem}>
        <MaterialCommunityIcons name="check-decagram" size={24} color="#22c55e" />
        <Text style={styles.summaryValue}>{summary.completedChallenges}</Text>
        <Text style={styles.summaryLabel}>Completed</Text>
      </View>
      {summary.currentLeaderboardRank !== null && (
        <>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <MaterialCommunityIcons name="podium" size={24} color="#3b82f6" />
            <Text style={styles.summaryValue}>#{summary.currentLeaderboardRank}</Text>
            <Text style={styles.summaryLabel}>Rank</Text>
          </View>
        </>
      )}
    </View>
  );
}

export default function MemberChallengesPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<MemberChallengesDashboard>(EMPTY_DASHBOARD);
  const [activeTab, setActiveTab] = useState<'active' | 'completed' | 'upcoming' | 'expired'>('active');

  const loadChallenges = useCallback(async () => {
    try {
      setLoading(true);
      const authState = getAuthState();
      if (!authState?.token) {
        setDashboard(EMPTY_DASHBOARD);
        return;
      }
      const data = await memberApi.getChallenges(authState.token);
      setDashboard(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load challenges';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChallenges();
  }, [loadChallenges]);

  const handleStartChallenge = async (challengeId: string) => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      await memberApi.startChallenge(challengeId, authState.token);
      Alert.alert('Success', 'Challenge started! Good luck!');
      await loadChallenges();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start challenge';
      Alert.alert('Error', message);
    }
  };

  const getChallengesForTab = () => {
    switch (activeTab) {
      case 'active': return dashboard.activeChallenges;
      case 'completed': return dashboard.completedChallenges;
      case 'upcoming': return dashboard.upcomingChallenges;
      case 'expired': return dashboard.expiredChallenges;
      default: return [];
    }
  };

  const tabs: Array<{ key: 'active' | 'completed' | 'upcoming' | 'expired'; label: string; count: number }> = [
    { key: 'active', label: 'Active', count: dashboard.activeChallenges.length },
    { key: 'completed', label: 'Completed', count: dashboard.completedChallenges.length },
    { key: 'upcoming', label: 'Upcoming', count: dashboard.upcomingChallenges.length },
    { key: 'expired', label: 'Expired', count: dashboard.expiredChallenges.length },
  ];

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={AppColors.primary} />
      </View>
    );
  }

  const challenges = getChallengesForTab();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={AppColors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Challenges</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <SummaryCard summary={dashboard.summary} />

        <View style={styles.tabsContainer}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tab, activeTab === tab.key && styles.tabActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
                {tab.label}
              </Text>
              {tab.count > 0 && (
                <View style={[styles.tabBadge, activeTab === tab.key && styles.tabBadgeActive]}>
                  <Text style={[styles.tabBadgeText, activeTab === tab.key && styles.tabBadgeTextActive]}>
                    {tab.count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {challenges.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="trophy-outline" size={64} color={AppColors.textMuted} />
            <Text style={styles.emptyTitle}>
              {activeTab === 'active' ? 'No Active Challenges' :
               activeTab === 'completed' ? 'No Completed Challenges' :
               activeTab === 'upcoming' ? 'No Upcoming Challenges' :
               'No Expired Challenges'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {activeTab === 'active' ? 'Start a new challenge to begin your fitness journey!' :
               'Check back later for new challenges.'}
            </Text>
          </View>
        ) : (
          <View style={styles.challengesList}>
            {challenges.map((challenge) => (
              <ChallengeCard
                key={challenge.id}
                challenge={challenge}
                onStart={() => handleStartChallenge(challenge.id)}
              />
            ))}
          </View>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: AppColors.text,
  },
  headerSpacer: {
    width: 32,
  },
  content: {
    flex: 1,
  },
  summaryCard: {
    flexDirection: 'row',
    margin: 16,
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: AppColors.border,
    marginVertical: 4,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '700',
    color: AppColors.text,
    marginTop: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: AppColors.textMuted,
    marginTop: 4,
  },
  tabsContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    padding: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  tabActive: {
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  tabText: {
    fontSize: 13,
    color: AppColors.textMuted,
    fontWeight: '500',
  },
  tabTextActive: {
    color: AppColors.primary,
    fontWeight: '600',
  },
  tabBadge: {
    marginLeft: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: AppColors.border,
    borderRadius: 10,
  },
  tabBadgeActive: {
    backgroundColor: AppColors.primary + '22',
  },
  tabBadgeText: {
    fontSize: 11,
    color: AppColors.textMuted,
    fontWeight: '600',
  },
  tabBadgeTextActive: {
    color: AppColors.primary,
  },
  challengesList: {
    paddingHorizontal: 16,
  },
  challengeCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  challengeHeader: {
    marginBottom: 8,
  },
  challengeTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  challengeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AppColors.text,
    flex: 1,
    marginRight: 8,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  difficultyText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  challengeDescription: {
    fontSize: 13,
    color: AppColors.textMuted,
    marginBottom: 12,
    lineHeight: 18,
  },
  challengeMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: AppColors.textMuted,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AppColors.primary,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  startButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  progressContainer: {
    marginTop: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 12,
    color: AppColors.textMuted,
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: AppColors.primary,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#f3f4f6',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: AppColors.primary,
    borderRadius: 3,
  },
  progressDetail: {
    fontSize: 12,
    color: AppColors.textMuted,
    marginTop: 6,
  },
  completedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  completedText: {
    fontSize: 12,
    color: '#22c55e',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AppColors.text,
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: AppColors.textMuted,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 18,
  },
  bottomSpacer: {
    height: 32,
  },
});