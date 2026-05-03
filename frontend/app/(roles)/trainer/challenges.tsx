import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi, TrainerChallenge, TrainerEquipmentOption, TrainerChallengeApproval } from '@/lib/trainer-api';
import { AppColors } from '@/constants/theme';
import { PageHeader, SectionHeader, SurfaceCard } from '@/components/ui/trainer-dashboard';

const WORKOUT_GOAL_TYPES: Array<TrainerChallenge['workoutGoalType']> = ['none', 'duration-minutes', 'reps', 'sets'];

const toIsoOrNull = (value: string) => {
  const normalized = value.trim();
  if (!normalized) return null;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
};

const asInputDate = (value: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const safeUpper = (value: unknown, fallback = 'N/A') => {
  if (typeof value !== 'string' || !value.trim()) {
    return fallback;
  }
  return value.toUpperCase();
};

export default function TrainerChallengesPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [challenges, setChallenges] = useState<TrainerChallenge[]>([]);
  const [equipmentOptions, setEquipmentOptions] = useState<TrainerEquipmentOption[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<TrainerChallengeApproval[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pointsReward, setPointsReward] = useState('25');
  const [workoutGoalType, setWorkoutGoalType] = useState<TrainerChallenge['workoutGoalType']>('none');
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>('');
  const [targetValue, setTargetValue] = useState('1');
  const [targetUnit, setTargetUnit] = useState('steps');
  const [requiresTrainerApproval, setRequiresTrainerApproval] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setPointsReward('25');
    setWorkoutGoalType('none');
    setSelectedEquipmentId('');
    setTargetValue('1');
    setTargetUnit('steps');
    setRequiresTrainerApproval(false);
    setStartDate('');
    setEndDate('');
  };

  const loadChallenges = useCallback(async () => {
    try {
      setLoading(true);
      const authState = getAuthState();
      if (!authState?.token) {
        setChallenges([]);
        setEquipmentOptions([]);
        setPendingApprovals([]);
        setLoading(false);
        return;
      }
      const [challengeResult, equipmentResult, approvalResult] = await Promise.allSettled([
        trainerApi.listChallenges(authState.token),
        trainerApi.listChallengeEquipment(authState.token),
        trainerApi.listPendingChallengeApprovals(authState.token),
      ]);

      if (challengeResult.status === 'fulfilled') {
        setChallenges(challengeResult.value || []);
      }

      if (equipmentResult.status === 'fulfilled') {
        setEquipmentOptions(equipmentResult.value || []);
      } else {
        setEquipmentOptions([]);
      }

      if (approvalResult.status === 'fulfilled') {
        setPendingApprovals(approvalResult.value || []);
      } else {
        setPendingApprovals([]);
      }

      if (challengeResult.status === 'rejected' && equipmentResult.status === 'rejected' && approvalResult.status === 'rejected') {
        throw challengeResult.reason || equipmentResult.reason || approvalResult.reason;
      }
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

  const handleCreateChallenge = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      const normalizedTitle = title.trim();
      const points = Number(pointsReward);
      const target = Number(targetValue);
      if (!normalizedTitle) {
        Alert.alert('Validation', 'Challenge title is required.');
        return;
      }
      if (!Number.isFinite(points) || points <= 0) {
        Alert.alert('Validation', 'Points reward must be greater than 0.');
        return;
      }
      if (!Number.isFinite(target) || target <= 0) {
        Alert.alert('Validation', 'Target value must be greater than 0.');
        return;
      }
      if (workoutGoalType === 'none') {
        Alert.alert('Validation', 'Select a workout goal type for this challenge.');
        return;
      }
      if (!selectedEquipmentId) {
        Alert.alert('Validation', 'Please select equipment for this workout challenge.');
        return;
      }

      setSaving(true);
      const resolvedTargetUnit =
        workoutGoalType === 'duration-minutes'
          ? 'minutes'
          : workoutGoalType === 'reps'
            ? 'reps'
            : workoutGoalType === 'sets'
              ? 'sets'
              : targetUnit.trim() || 'reps';
      const input = {
        title: normalizedTitle,
        description: description.trim(),
        category: 'workout',
        difficulty: 'medium',
        challengeType: 'one-time',
        completionMode: 'progress',
        workoutGoalType,
        equipmentId: selectedEquipmentId,
        pointsReward: points,
        targetValue: target,
        targetUnit: resolvedTargetUnit,
        requiresTrainerApproval,
        startsAt: toIsoOrNull(startDate),
        endsAt: toIsoOrNull(endDate),
      };

      if (editingId) {
        await trainerApi.updateChallenge(editingId, input as Partial<TrainerChallenge>, authState.token);
        Alert.alert('Success', 'Challenge updated successfully.');
      } else {
        await trainerApi.createChallenge(input, authState.token);
        Alert.alert('Success', 'Challenge created successfully.');
      }

      resetForm();
      await loadChallenges();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save challenge';
      Alert.alert('Error', message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleChallenge = async (challenge: TrainerChallenge) => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      const nextActive = !challenge.isActive;
      await trainerApi.updateChallenge(challenge.id, { isActive: nextActive }, authState.token);
      setChallenges((prev) =>
        prev.map((item) => (item.id === challenge.id ? { ...item, isActive: nextActive } : item))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update challenge';
      Alert.alert('Error', message);
    }
  };

  const handleEditChallenge = (challenge: TrainerChallenge) => {
    setEditingId(challenge.id);
    setTitle(challenge.title);
    setDescription(challenge.description || '');
    setPointsReward(String(challenge.pointsReward));
    setWorkoutGoalType(challenge.workoutGoalType || 'none');
    setSelectedEquipmentId(challenge.equipmentId || '');
    setTargetValue(String(challenge.targetValue || 1));
    setTargetUnit(challenge.targetUnit || 'steps');
    setRequiresTrainerApproval(!!challenge.requiresTrainerApproval);
    setStartDate(asInputDate(challenge.startsAt));
    setEndDate(asInputDate(challenge.endsAt));
  };

  const handleDeleteChallenge = async (challenge: TrainerChallenge) => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      await trainerApi.deleteChallenge(challenge.id, authState.token);
      setChallenges((prev) => prev.filter((item) => item.id !== challenge.id));
      if (editingId === challenge.id) {
        resetForm();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete challenge';
      Alert.alert('Error', message);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <PageHeader title="Challenges" subtitle="Create point-based member challenges" onBack={() => router.back()} />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={AppColors.primary} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentWrap}>
      <PageHeader title="Challenges" subtitle="Create point-based member challenges" onBack={() => router.back()} />

      <View style={styles.innerWrap}>
        <SectionHeader title={editingId ? 'Update Challenge' : 'Create Challenge'} />
        <SurfaceCard>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Challenge title"
            placeholderTextColor="#9ca3af"
            style={styles.input}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Description (optional)"
            placeholderTextColor="#9ca3af"
            style={[styles.input, styles.descriptionInput]}
            multiline
          />

          <View style={styles.row}>
            <TextInput
              value={pointsReward}
              onChangeText={setPointsReward}
              placeholder="Points"
              keyboardType="numeric"
              placeholderTextColor="#9ca3af"
              style={[styles.input, styles.pointsInput]}
            />
            <TextInput
              value={targetValue}
              onChangeText={setTargetValue}
              placeholder="Target value"
              keyboardType="numeric"
              placeholderTextColor="#9ca3af"
              style={[styles.input, styles.pointsInput]}
            />
            <Text style={styles.helperText}>Workout goal type</Text>
            <View style={styles.categoryRow}>
              {WORKOUT_GOAL_TYPES.map((value) => (
                <TouchableOpacity
                  key={value}
                  onPress={() => {
                    setWorkoutGoalType(value);
                  }}
                  style={[styles.categoryChip, workoutGoalType === value ? styles.categoryChipActive : null]}
                >
                  <Text style={[styles.categoryChipText, workoutGoalType === value ? styles.categoryChipTextActive : null]}>
                    {value}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {workoutGoalType !== 'none' && (
              <>
                <Text style={styles.helperText}>Select equipment</Text>
                {equipmentOptions.length === 0 ? (
                  <Text style={styles.emptyHint}>No equipment loaded yet. Ask admin to add equipment or refresh the page.</Text>
                ) : (
                  <View style={styles.categoryRow}>
                    {equipmentOptions.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => setSelectedEquipmentId(item.id)}
                        style={[styles.categoryChip, selectedEquipmentId === item.id ? styles.categoryChipActive : null]}
                      >
                        <Text style={[styles.categoryChipText, selectedEquipmentId === item.id ? styles.categoryChipTextActive : null]}>
                          {item.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </>
            )}
            {workoutGoalType !== 'none' && (
              <TextInput
                value={targetUnit}
                onChangeText={setTargetUnit}
                placeholder={workoutGoalType === 'duration-minutes' ? 'minutes' : workoutGoalType}
                placeholderTextColor="#9ca3af"
                style={[styles.input, styles.pointsInput]}
              />
            )}
            <TextInput
              value={startDate}
              onChangeText={setStartDate}
              placeholder="Start date (YYYY-MM-DD)"
              placeholderTextColor="#9ca3af"
              style={[styles.input, styles.pointsInput]}
            />
            <TextInput
              value={endDate}
              onChangeText={setEndDate}
              placeholder="End date (YYYY-MM-DD)"
              placeholderTextColor="#9ca3af"
              style={[styles.input, styles.pointsInput]}
            />
            <TouchableOpacity
              style={[styles.toggleButton, requiresTrainerApproval ? styles.toggleOn : styles.toggleOff]}
              onPress={() => setRequiresTrainerApproval((prev) => !prev)}
            >
              <Text style={styles.toggleButtonText}>
                {requiresTrainerApproval ? 'TRAINER APPROVAL: ON' : 'TRAINER APPROVAL: OFF'}
              </Text>
            </TouchableOpacity>
          </View>

          <SectionHeader title={`Pending Approvals (${pendingApprovals.length})`} />
          {pendingApprovals.length === 0 ? (
            <SurfaceCard>
              <Text style={styles.emptyText}>No challenge submissions waiting for approval.</Text>
            </SurfaceCard>
          ) : (
            <View style={styles.challengeList}>
              {pendingApprovals.map((item) => (
                <SurfaceCard key={item.id}>
                  <View style={styles.challengeRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.challengeTitle}>{item.challenge?.title || 'Challenge'}</Text>
                      <Text style={styles.challengeMeta}>{item.member?.name || 'Member'}</Text>
                      <Text style={styles.challengeMeta}>
                        Progress: {item.progressValue || item.progressDays || 0}
                      </Text>
                      {!!item.proofNote && <Text style={styles.challengeDescription}>{item.proofNote}</Text>}
                    </View>
                    <View style={styles.challengeActionColumn}>
                      <TouchableOpacity
                        style={styles.editButton}
                        onPress={async () => {
                          try {
                            const authState = getAuthState();
                            if (!authState?.token) return;
                            await trainerApi.approveChallengeSubmission(item.id, authState.token);
                            await loadChallenges();
                          } catch (error) {
                            Alert.alert('Error', error instanceof Error ? error.message : 'Failed to approve submission');
                          }
                        }}
                      >
                        <Text style={styles.editButtonText}>APPROVE</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={async () => {
                          try {
                            const authState = getAuthState();
                            if (!authState?.token) return;
                            await trainerApi.rejectChallengeSubmission(item.id, authState.token);
                            await loadChallenges();
                          } catch (error) {
                            Alert.alert('Error', error instanceof Error ? error.message : 'Failed to reject submission');
                          }
                        }}
                      >
                        <Text style={styles.deleteButtonText}>REJECT</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </SurfaceCard>
              ))}
            </View>
          )}

          <TouchableOpacity style={styles.createButton} onPress={handleCreateChallenge} disabled={saving}>
            <Text style={styles.createButtonText}>{saving ? 'SAVING...' : editingId ? 'UPDATE CHALLENGE' : 'CREATE CHALLENGE'}</Text>
          </TouchableOpacity>
          {editingId && (
            <TouchableOpacity style={styles.cancelButton} onPress={resetForm}>
              <Text style={styles.cancelButtonText}>CANCEL EDIT</Text>
            </TouchableOpacity>
          )}
        </SurfaceCard>

        <SectionHeader title={`Existing Challenges (${challenges.length})`} />
        {challenges.length === 0 ? (
          <SurfaceCard>
            <Text style={styles.emptyText}>No challenges yet.</Text>
          </SurfaceCard>
        ) : (
          <View style={styles.challengeList}>
            {challenges.map((challenge) => (
              <SurfaceCard key={challenge.id}>
                <View style={styles.challengeRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.challengeTitle}>{challenge.title}</Text>
                    {!!challenge.description && <Text style={styles.challengeDescription}>{challenge.description}</Text>}
                    <Text style={styles.challengeMeta}>
                      {safeUpper(challenge.workoutGoalType)} · target {challenge.targetValue || 0} {challenge.targetUnit || 'unit'} · {challenge.pointsReward || 0} pts
                    </Text>
                    <Text style={styles.challengeMeta}>Equipment: {challenge.equipmentName || 'N/A'}</Text>
                    <Text style={styles.challengeMeta}>
                      {challenge.completionCount} completions · {challenge.startsAt ? asInputDate(challenge.startsAt) : 'No start'} - {challenge.endsAt ? asInputDate(challenge.endsAt) : 'No end'}
                    </Text>
                  </View>
                  <View style={styles.challengeActionColumn}>
                    <TouchableOpacity
                      style={[styles.toggleButton, challenge.isActive ? styles.toggleOn : styles.toggleOff]}
                      onPress={() => handleToggleChallenge(challenge)}
                    >
                      <Text style={styles.toggleButtonText}>{challenge.isActive ? 'ACTIVE' : 'PAUSED'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.editButton} onPress={() => handleEditChallenge(challenge)}>
                      <Text style={styles.editButtonText}>EDIT</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.deleteButton} onPress={() => handleDeleteChallenge(challenge)}>
                      <Text style={styles.deleteButtonText}>DELETE</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </SurfaceCard>
            ))}
          </View>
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
  contentWrap: {
    paddingBottom: 120,
  },
  innerWrap: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: '#d7dde3',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#1f2937',
    fontSize: 14,
    marginBottom: 10,
    backgroundColor: '#ffffff',
  },
  descriptionInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  row: {
    gap: 10,
  },
  pointsInput: {
    marginBottom: 0,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: '#d7dde3',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#ffffff',
  },
  categoryChipActive: {
    borderColor: AppColors.primary,
    backgroundColor: AppColors.primaryLight,
  },
  categoryChipText: {
    fontSize: 12,
    color: '#4b5563',
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  categoryChipTextActive: {
    color: AppColors.primaryDark,
  },
  helperText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 4,
  },
  emptyHint: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 8,
  },
  createButton: {
    marginTop: 10,
    backgroundColor: AppColors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  createButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  emptyText: {
    textAlign: 'center',
    color: '#9ca3af',
    fontWeight: '600',
    paddingVertical: 20,
  },
  challengeList: {
    gap: 10,
  },
  challengeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  challengeActionColumn: {
    gap: 8,
    minWidth: 80,
  },
  challengeTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1f2937',
    marginBottom: 4,
  },
  challengeDescription: {
    fontSize: 13,
    color: '#4b5563',
    marginBottom: 6,
  },
  challengeMeta: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '700',
  },
  toggleButton: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 74,
    alignItems: 'center',
  },
  toggleOn: {
    backgroundColor: '#e8f8eb',
  },
  toggleOff: {
    backgroundColor: '#eceff3',
  },
  toggleButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1f2937',
  },
  editButton: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#e8eef7',
  },
  editButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1e40af',
  },
  deleteButton: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#fee2e2',
  },
  deleteButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#b91c1c',
  },
  cancelButton: {
    marginTop: 8,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#eef2f7',
  },
  cancelButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
});
