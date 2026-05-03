import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi } from '@/lib/trainer-api';

const COLORS = {
  primary: '#4ED800',
  primaryContainer: '#D3E7B0',
  onPrimaryContainer: '#226900',
  surface: '#F5F5F5',
  surfaceContainer: '#E8E8E8',
  onSurface: '#1C1C1C',
  onSurfaceVariant: '#49454E',
  error: '#DC2626',
  warning: '#F59E0B',
};

type MealPlan = {
  _id: string;
  name: string;
  description?: string;
  goal?: string;
  difficulty?: string;
  durationWeeks?: number;
  status: 'active' | 'archived';
  createdAt: string;
  meals?: Array<{
    name: string;
    timeLabel: string;
    foods?: Array<{ name: string; calories: number }>;
  }>;
};

type WorkoutPlan = {
  _id: string;
  name: string;
  description?: string;
  goal?: string;
  difficulty?: string;
  durationWeeks?: number;
  status: 'active' | 'archived';
  createdAt: string;
  exercises?: Array<{
    name: string;
    scheduledDay?: string;
    targetMetrics?: { sets?: number; reps?: string; durationMinutes?: number };
  }>;
};

export default function MemberProfilePage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const authState = getAuthState();
  const [member, setMember] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mealPlans, setMealPlans] = useState<MealPlan[]>([]);
  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [planModalVisible, setPlanModalVisible] = useState(false);
  const [planType, setPlanType] = useState<'meal' | 'workout'>('meal');

  useEffect(() => {
    loadMemberProfile();
  }, [memberId]);

  const loadMemberProfile = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token || !memberId) return;
      
      // Load member profile and plans in parallel
      const [memberData, mealPlansRes, workoutPlansRes] = await Promise.all([
        trainerApi.getMemberProfile(memberId, authState.token),
        trainerApi.getAllMealPlansForMember(memberId, authState.token, 'all').catch(() => ({ data: [] })),
        trainerApi.getAllWorkoutPlansForMember(memberId, authState.token, 'all').catch(() => ({ data: [] })),
      ]);
      
      setMember(memberData);
      setMealPlans(mealPlansRes.data || []);
      setWorkoutPlans(workoutPlansRes.data || []);
    } catch (error) {
      console.error('Error loading member:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEditPlan = (plan: any, type: 'meal' | 'workout') => {
    setSelectedPlan(plan);
    setPlanType(type);
    setPlanModalVisible(true);
  };

  const handleArchivePlan = async (planId: string, type: 'meal' | 'workout') => {
    const authState = getAuthState();
    if (!authState?.token) return;

    Alert.alert(
      'Archive Plan',
      'Are you sure you want to archive this plan?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            try {
              setPlansLoading(true);
              if (type === 'meal') {
                await trainerApi.archiveMealPlan(planId, authState.token);
                setMealPlans(prev => prev.map(p => p._id === planId ? { ...p, status: 'archived' } : p));
              } else {
                await trainerApi.archiveWorkoutPlan(planId, authState.token);
                setWorkoutPlans(prev => prev.map(p => p._id === planId ? { ...p, status: 'archived' } : p));
              }
              Alert.alert('Success', 'Plan archived successfully');
            } catch (error: any) {
              Alert.alert('Error', error?.message || 'Failed to archive plan');
            } finally {
              setPlansLoading(false);
            }
          },
        },
      ]
    );
  };

  const renderPlanCard = (plan: any, type: 'meal' | 'workout') => {
    const isArchived = plan.status === 'archived';
    const itemCount = type === 'meal' 
      ? plan.meals?.length || 0 
      : plan.exercises?.length || 0;
    
    return (
      <View 
        key={plan._id}
        style={{
          backgroundColor: 'white',
          borderRadius: 12,
          padding: 16,
          marginBottom: 12,
          opacity: isArchived ? 0.7 : 1,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.onSurface, marginBottom: 4 }}>
              {plan.name}
            </Text>
            {plan.description && (
              <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, marginBottom: 4 }} numberOfLines={2}>
                {plan.description}
              </Text>
            )}
          </View>
          <View style={{
            backgroundColor: isArchived ? COLORS.surfaceContainer : COLORS.primaryContainer,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 8,
          }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: isArchived ? COLORS.onSurfaceVariant : COLORS.onPrimaryContainer }}>
              {plan.status?.toUpperCase() || 'ACTIVE'}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
          {plan.goal && (
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 10, color: COLORS.onSurfaceVariant, fontWeight: '600' }}>GOAL</Text>
              <Text style={{ fontSize: 12, color: COLORS.onSurface }}>{plan.goal}</Text>
            </View>
          )}
          {plan.difficulty && (
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 10, color: COLORS.onSurfaceVariant, fontWeight: '600' }}>DIFFICULTY</Text>
              <Text style={{ fontSize: 12, color: COLORS.onSurface }}>{plan.difficulty}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 10, color: COLORS.onSurfaceVariant, fontWeight: '600' }}>ITEMS</Text>
            <Text style={{ fontSize: 12, color: COLORS.onSurface }}>{itemCount} {type === 'meal' ? 'meals' : 'exercises'}</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={() => handleEditPlan(plan, type)}
            style={{
              flex: 1,
              backgroundColor: COLORS.primary,
              borderRadius: 8,
              paddingVertical: 10,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: COLORS.onPrimaryContainer, fontWeight: '700', fontSize: 12 }}>
              EDIT ✏️
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleArchivePlan(plan._id, type)}
            style={{
              flex: 1,
              backgroundColor: isArchived ? COLORS.surfaceContainer : COLORS.error,
              borderRadius: 8,
              paddingVertical: 10,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: isArchived ? COLORS.onSurfaceVariant : 'white', fontWeight: '700', fontSize: 12 }}>
              {isArchived ? 'ARCHIVED' : 'ARCHIVE 🗑️'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderPlanModal = () => {
    if (!selectedPlan) return null;

    const isArchived = selectedPlan.status === 'archived';

    return (
      <Modal
        visible={planModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPlanModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: COLORS.surface }}>
          <View style={{ 
            paddingHorizontal: 16, 
            paddingTop: Math.max(insets.top, 16), 
            paddingBottom: 16, 
            backgroundColor: 'white',
            borderBottomWidth: 1,
            borderBottomColor: COLORS.surfaceContainer,
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => setPlanModalVisible(false)}>
                <Text style={{ fontSize: 24 }}>✕</Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 18, fontWeight: '700', color: COLORS.onSurface }}>
                {planType === 'meal' ? 'Meal Plan' : 'Workout Plan'}
              </Text>
              <View style={{ width: 40 }} />
            </View>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
            <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: COLORS.onSurface, marginBottom: 8 }}>
                {selectedPlan.name}
              </Text>
              {selectedPlan.description && (
                <Text style={{ fontSize: 14, color: COLORS.onSurfaceVariant, marginBottom: 16 }}>
                  {selectedPlan.description}
                </Text>
              )}

              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
                {selectedPlan.goal && (
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600' }}>GOAL</Text>
                    <Text style={{ fontSize: 14, color: COLORS.onSurface }}>{selectedPlan.goal}</Text>
                  </View>
                )}
                {selectedPlan.difficulty && (
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600' }}>DIFFICULTY</Text>
                    <Text style={{ fontSize: 14, color: COLORS.onSurface }}>{selectedPlan.difficulty}</Text>
                  </View>
                )}
                {selectedPlan.durationWeeks && (
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600' }}>DURATION</Text>
                    <Text style={{ fontSize: 14, color: COLORS.onSurface }}>{selectedPlan.durationWeeks} weeks</Text>
                  </View>
                )}
              </View>

              <View style={{ 
                backgroundColor: isArchived ? COLORS.surfaceContainer : COLORS.primaryContainer,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 20,
                alignSelf: 'flex-start',
              }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: isArchived ? COLORS.onSurfaceVariant : COLORS.onPrimaryContainer }}>
                  {selectedPlan.status?.toUpperCase() || 'ACTIVE'}
                </Text>
              </View>
            </View>

            {planType === 'meal' && selectedPlan.meals && (
              <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 16 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.onSurface, marginBottom: 12 }}>
                  Meals ({selectedPlan.meals.length})
                </Text>
                {selectedPlan.meals.map((meal: any, index: number) => (
                  <View key={index} style={{ 
                    paddingVertical: 12, 
                    borderBottomWidth: index < selectedPlan.meals.length - 1 ? 1 : 0,
                    borderBottomColor: COLORS.surfaceContainer,
                  }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>{meal.name}</Text>
                      <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant }}>{meal.timeLabel}</Text>
                    </View>
                    {meal.foods && meal.foods.length > 0 && (
                      <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, marginTop: 4 }}>
                        {meal.foods.length} food items
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            )}

            {planType === 'workout' && selectedPlan.exercises && (
              <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 16 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.onSurface, marginBottom: 12 }}>
                  Exercises ({selectedPlan.exercises.length})
                </Text>
                {selectedPlan.exercises.map((exercise: any, index: number) => (
                  <View key={index} style={{ 
                    paddingVertical: 12, 
                    borderBottomWidth: index < selectedPlan.exercises.length - 1 ? 1 : 0,
                    borderBottomColor: COLORS.surfaceContainer,
                  }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>{exercise.name}</Text>
                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
                      {exercise.scheduledDay && (
                        <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant }}>Day: {exercise.scheduledDay}</Text>
                      )}
                      {exercise.targetMetrics?.sets && (
                        <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant }}>
                          {exercise.targetMetrics.sets} sets × {exercise.targetMetrics.reps} reps
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity
              onPress={() => {
                setPlanModalVisible(false);
                if (planType === 'meal') {
                  router.push({
                    pathname: '/(roles)/trainer/meal-plan',
                    params: { memberId: member._id, memberName: member.name, editPlanId: selectedPlan._id },
                  });
                } else {
                  router.push({
                    pathname: '/(roles)/trainer/create-workout-plan',
                    params: { memberId: member._id, memberName: member.name, trainerId: authState.user?.id || '', editPlanId: selectedPlan._id },
                  });
                }
              }}
              style={{
                backgroundColor: COLORS.primary,
                borderRadius: 12,
                paddingVertical: 16,
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <Text style={{ color: COLORS.onPrimaryContainer, fontWeight: '700', fontSize: 16 }}>
                EDIT FULL PLAN 📝
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setPlanModalVisible(false)}
              style={{
                backgroundColor: COLORS.surfaceContainer,
                borderRadius: 12,
                paddingVertical: 16,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: COLORS.onSurface, fontWeight: '600', fontSize: 16 }}>
                Close
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    );
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!member) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface }}>
        <Text style={{ color: COLORS.onSurfaceVariant }}>Member not found</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.surface }}
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={{ paddingHorizontal: 16, paddingTop: Math.max(insets.top, 16), paddingBottom: 20, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: COLORS.surfaceContainer }}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 20 }}>‹</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 28, fontWeight: 'bold', color: COLORS.onSurface }}>{member.name}</Text>
      </View>

      <View style={{ padding: 16 }}>
        {/* Profile Card */}
        <View style={{
          backgroundColor: COLORS.primary,
          borderRadius: 16,
          padding: 24,
          marginBottom: 24,
          alignItems: 'center',
        }}>
          <View style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: COLORS.onPrimaryContainer,
            justifyContent: 'center',
            alignItems: 'center',
            marginBottom: 16,
          }}>
            <Text style={{ fontSize: 40 }}>👤</Text>
          </View>
          <Text style={{
            fontSize: 24,
            fontWeight: 'bold',
            color: COLORS.onPrimaryContainer,
            marginBottom: 4,
          }}>
            {member.name}
          </Text>
          <Text style={{
            fontSize: 12,
            color: COLORS.onPrimaryContainer,
            opacity: 0.8,
            marginBottom: 16,
          }}>
            {member.email}
          </Text>
          <View style={{
            backgroundColor: COLORS.onPrimaryContainer,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 20,
            marginBottom: 12,
          }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.primary }}>
              {member.points || 0} POINTS
            </Text>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={{
          flexDirection: 'row',
          gap: 12,
          marginBottom: 24,
        }}>
          <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 12, padding: 16 }}>
            <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600', marginBottom: 8 }}>
              JOINED
            </Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold', color: COLORS.primary }}>
              {member.createdAt ? new Date(member.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
            </Text>
          </View>

          <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 12, padding: 16 }}>
            <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600', marginBottom: 8 }}>
              STATUS
            </Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold', color: COLORS.primary }}>
              {member.isEmailVerified ? 'Verified' : 'Pending'}
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={{ gap: 12 }}>
          <TouchableOpacity
            onPress={() => router.push({
              pathname: '/(roles)/trainer/award-points',
              params: { memberId: member._id, memberName: member.name },
            })}
            style={{
              backgroundColor: COLORS.primary,
              borderRadius: 12,
              paddingVertical: 16,
              alignItems: 'center',
            }}
          >
            <Text style={{
              color: COLORS.onPrimaryContainer,
              fontWeight: '700',
              fontSize: 16,
            }}>
              AWARD POINTS ⭐
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push({
              pathname: '/(roles)/trainer/meal-plan',
              params: { memberId: member._id, memberName: member.name },
            })}
            style={{
              backgroundColor: COLORS.primaryContainer,
              borderRadius: 12,
              paddingVertical: 16,
              alignItems: 'center',
            }}
          >
            <Text style={{
              color: COLORS.onPrimaryContainer,
              fontWeight: '700',
              fontSize: 16,
            }}>
              CREATE MEAL PLAN 🥗
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push({
              pathname: '/(roles)/trainer/create-workout-plan',
              params: { memberId: member._id, memberName: member.name, trainerId: authState.user?.id || '' },
            })}
            style={{
              backgroundColor: '#0f172a',
              borderRadius: 12,
              paddingVertical: 16,
              alignItems: 'center',
            }}
          >
            <Text style={{
              color: '#ffffff',
              fontWeight: '700',
              fontSize: 16,
            }}>
              CREATE WORKOUT PLAN 💪
            </Text>
          </TouchableOpacity>
        </View>

        {/* Existing Meal Plans */}
        <View style={{ marginTop: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Meal Plans ({mealPlans.length})
          </Text>
          {mealPlans.length === 0 ? (
            <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 16, alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: COLORS.onSurfaceVariant }}>No meal plans assigned yet</Text>
            </View>
          ) : (
            mealPlans.map((plan) => renderPlanCard(plan, 'meal'))
          )}
        </View>

        {/* Existing Workout Plans */}
        <View style={{ marginTop: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Workout Plans ({workoutPlans.length})
          </Text>
          {workoutPlans.length === 0 ? (
            <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 16, alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: COLORS.onSurfaceVariant }}>No workout plans assigned yet</Text>
            </View>
          ) : (
            workoutPlans.map((plan) => renderPlanCard(plan, 'workout'))
          )}
        </View>

        {/* Member Details */}
        <View style={{ marginTop: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Details
          </Text>
          <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 16 }}>
            <View style={{ marginBottom: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: COLORS.surfaceContainer }}>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600', marginBottom: 4 }}>
                EMAIL
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>
                {member.email}
              </Text>
            </View>
            <View>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600', marginBottom: 4 }}>
                MEMBER ID
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface, fontFamily: 'monospace' }}>
                {member._id}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Plan Detail Modal */}
      {renderPlanModal()}
    </ScrollView>
  );
}
