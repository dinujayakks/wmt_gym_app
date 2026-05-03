import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, FlatList, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi } from '@/lib/trainer-api';
import { LinearGradient } from 'expo-linear-gradient';
import { PageHeader } from '@/components/ui/trainer-dashboard';

const COLORS = {
  primary: '#4ED800',
  primaryContainer: '#D3E7B0',
  onPrimaryContainer: '#226900',
  surface: '#F5F5F5',
  surfaceContainer: '#E8E8E8',
  onSurface: '#1C1C1C',
  onSurfaceVariant: '#49454E',
};

export default function LeaderboardPage() {
  const router = useRouter();
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboard();
  }, [period]);

  const loadLeaderboard = async () => {
    try {
      setLoading(true);
      const authState = getAuthState();
      if (!authState?.token) return;
      const data = await trainerApi.getLeaderboard(period, authState.token);
      setLeaderboard(data.leaderboard || []);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const getMedalEmoji = (rank: number) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return null;
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.surface }}
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
    >
      <PageHeader
        title="Leaderboard"
        onBack={() => router.back()}
      />

      {/* Period Selector */}
      <View style={{ paddingHorizontal: 16, paddingVertical: 16 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['daily', 'weekly', 'monthly'].map((p) => (
            <TouchableOpacity
              key={p}
              onPress={() => setPeriod(p as any)}
              style={{
                flex: 1,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 20,
                backgroundColor: period === p ? '#d8f5e4' : 'white',
                borderWidth: 1,
                borderColor: period === p ? '#5acb7c' : COLORS.surfaceContainer,
                alignItems: 'center',
              }}
            >
              <Text style={{
                fontSize: 12,
                fontWeight: '700',
                color: period === p ? COLORS.onPrimaryContainer : COLORS.onSurfaceVariant,
                textTransform: 'capitalize',
              }}>
                {p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Top 3 Podium */}
      {leaderboard.length > 0 && (
        <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12, height: 280 }}>
            {/* Rank 2 */}
            {leaderboard[1] && (
              <View style={{ alignItems: 'center', flex: 1 }}>
                <View style={{
                  width: 60,
                  height: 60,
                  borderRadius: 30,
                  backgroundColor: COLORS.primaryContainer,
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginBottom: 8,
                }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.onPrimaryContainer }}>2</Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: COLORS.onSurface }}>
                  {leaderboard[1].name}
                </Text>
                <Text style={{ fontSize: 11, color: COLORS.primary, fontWeight: '700' }}>
                  {leaderboard[1].points} pts
                </Text>
                <View style={{
                  backgroundColor: COLORS.primaryContainer,
                  height: 80,
                  width: '100%',
                  marginTop: 8,
                  borderTopLeftRadius: 12,
                  borderTopRightRadius: 12,
                }} />
              </View>
            )}

            {/* Rank 1 */}
            {leaderboard[0] && (
              <View style={{ alignItems: 'center', flex: 1, marginBottom: 20 }}>
                <Text style={{ fontSize: 28, marginBottom: 4 }}>👑</Text>
                <View style={{
                  width: 70,
                  height: 70,
                  borderRadius: 35,
                  backgroundColor: COLORS.primary,
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginBottom: 8,
                  borderWidth: 4,
                  borderColor: COLORS.primaryContainer,
                }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.onPrimaryContainer }}>1</Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: 'bold', color: COLORS.onSurface }}>
                  {leaderboard[0].name}
                </Text>
                <Text style={{ fontSize: 12, color: COLORS.primary, fontWeight: '700' }}>
                  {leaderboard[0].points} pts
                </Text>
                <View style={{
                  backgroundColor: COLORS.primary,
                  height: 120,
                  width: '100%',
                  marginTop: 8,
                  borderTopLeftRadius: 12,
                  borderTopRightRadius: 12,
                }} />
              </View>
            )}

            {/* Rank 3 */}
            {leaderboard[2] && (
              <View style={{ alignItems: 'center', flex: 1 }}>
                <View style={{
                  width: 60,
                  height: 60,
                  borderRadius: 30,
                  backgroundColor: COLORS.primaryContainer,
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginBottom: 8,
                }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.onPrimaryContainer }}>3</Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: COLORS.onSurface }}>
                  {leaderboard[2].name}
                </Text>
                <Text style={{ fontSize: 11, color: COLORS.primary, fontWeight: '700' }}>
                  {leaderboard[2].points} pts
                </Text>
                <View style={{
                  backgroundColor: COLORS.primaryContainer,
                  height: 60,
                  width: '100%',
                  marginTop: 8,
                  borderTopLeftRadius: 12,
                  borderTopRightRadius: 12,
                }} />
              </View>
            )}
          </View>
        </View>
      )}

      {/* Rest of Leaderboard */}
      <View style={{ paddingHorizontal: 16 }}>
        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : (
          <FlatList
            scrollEnabled={false}
            data={leaderboard.slice(3)}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <LinearGradient style={{
                borderRadius: 14,
                paddingHorizontal: 16,
                paddingVertical: 12,
                marginBottom: 10,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderWidth: 1,
                borderColor: '#e4ebf2',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.1,
                shadowRadius: 10,
                elevation: 4,
              }}
                colors={index % 2 === 0 ? ['#ffffff', '#eef7ff'] : ['#ffffff', '#f4f5ff']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <View style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: COLORS.primaryContainer,
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 12,
                  }}>
                    <Text style={{ fontWeight: 'bold', color: COLORS.onPrimaryContainer }}>
                      #{index + 4}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>
                      {item.name}
                    </Text>
                    <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant }}>
                      {item.email}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: COLORS.primary }}>
                  {item.points}
                </Text>
              </LinearGradient>
            )}
            ListEmptyComponent={
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <Text style={{ color: COLORS.onSurfaceVariant }}>No more members</Text>
              </View>
            }
          />
        )}
      </View>
    </ScrollView>
  );
}
