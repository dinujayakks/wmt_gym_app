import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi } from '@/lib/trainer-api';
import {
  createWorkoutPlan,
  createCustomExercise,
  getExerciseLibrary,
  getWorkoutPlanById,
  type CreateExercisePayload,
  type Difficulty,
  type Exercise,
} from '@/lib/workout-plan-api';
import { AppColors } from '@/constants/theme';

const EQUIPMENT_TYPES = ['Cardio', 'Strength', 'Flexibility', 'Other'];
const METRIC_PROFILES = ['Strength', 'Cardio', 'Flexibility', 'Mixed'];
const DIFFICULTIES: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced'];
const GOALS = ['Weight Loss', 'Muscle Gain', 'Strength', 'Endurance', 'Fitness', 'Flexibility'];
const SCHEDULE_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Anytime'];

type SelectedExercise = {
  exerciseId: string;
  name: string;
  equipment: string;
  equipmentType: 'Cardio' | 'Strength' | 'Weights' | 'Flexibility' | 'Other';
  metricProfile: 'Strength' | 'Cardio' | 'Flexibility' | 'Mixed';
  muscleGroup: string;
  difficulty: Difficulty;
  sets: number;
  reps: string;
  restSeconds: number;
  instructions: string;
  imageUrl: string;
  targetMetrics: {
    durationMinutes?: number | null;
    sets?: number | null;
    reps?: number | null;
    weight?: number | null;
    distance?: number | null;
    calories?: number | null;
    avgSpeed?: number | null;
  };
  scheduledDay?: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday' | 'Anytime';
};

const profileFromEquipmentType = (equipmentType?: string) => {
  if (equipmentType === 'Cardio' || equipmentType === 'Strength' || equipmentType === 'Flexibility') return equipmentType;
  return 'Mixed';
};

export default function CreateWorkoutPlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { memberId, memberName, trainerId: paramTrainerId, editPlanId } = useLocalSearchParams<{
    memberId: string;
    memberName: string;
    trainerId: string;
    editPlanId?: string;
  }>();
  const normalizedEditPlanId = Array.isArray(editPlanId) ? editPlanId[0] : editPlanId;

  const authState = getAuthState();
  const token = authState?.token || '';
  const trainerId = (paramTrainerId || authState?.user?.id || '') as string;

  // Plan details
  const [planName, setPlanName] = useState('');
  const [description, setDescription] = useState('');
  const [goal, setGoal] = useState('Fitness');
  const [difficulty, setDifficulty] = useState<Difficulty>('Beginner');
  const [durationWeeks, setDurationWeeks] = useState('4');

  // Exercise library
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [search, setSearch] = useState('');
  const [libLoading, setLibLoading] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showCreateExerciseModal, setShowCreateExerciseModal] = useState(false);
  const [creatingExercise, setCreatingExercise] = useState(false);
  const [newExercise, setNewExercise] = useState<CreateExercisePayload>({
    name: '',
    category: 'General',
    equipment: '',
    muscleGroup: '',
    difficulty: 'Beginner',
    defaultSets: 3,
    equipmentType: 'Strength',
    metricProfile: 'Strength',
    defaultReps: '10',
    defaultRestSeconds: 60,
    instructions: '',
    image: null,
  });

  // Selected exercises
  const [selected, setSelected] = useState<SelectedExercise[]>([]);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<'details' | 'exercises' | 'review'>('details');

  useEffect(() => {
    if (token) loadLibrary();
  }, [token]);

  // Load existing plan for editing
  useEffect(() => {
    if (normalizedEditPlanId && token && memberId) {
      loadPlanForEdit();
    }
  }, [normalizedEditPlanId, token, memberId]);

  const loadPlanForEdit = async () => {
    if (!normalizedEditPlanId || !token) return;
    setLibLoading(true);
    try {
      const res = await getWorkoutPlanById(normalizedEditPlanId, token);
      const plan = res.data;
      if (plan) {
        setPlanName(plan.name || '');
        setDescription(plan.description || '');
        setGoal(plan.goal || 'Fitness');
        setDifficulty(plan.difficulty || 'Beginner');
        setDurationWeeks(String(plan.durationWeeks || 4));
        
        // Convert exercises from the plan to selected format
        if (plan.exercises && Array.isArray(plan.exercises)) {
          const loadedExercises: SelectedExercise[] = plan.exercises.map((ex: any, idx: number) => ({
            exerciseId: ex.exerciseId || ex._id || '',
            name: ex.name || '',
            equipment: ex.equipment || '',
            equipmentType: ex.equipmentType || 'Strength',
            metricProfile: ex.metricProfile || 'Strength',
            muscleGroup: ex.muscleGroup || '',
            difficulty: ex.difficulty || 'Beginner',
            sets: ex.sets || 3,
            reps: ex.reps || '10',
            restSeconds: ex.restSeconds || 60,
            instructions: ex.instructions || '',
            imageUrl: ex.imageUrl || '',
            targetMetrics: ex.targetMetrics || {},
            scheduledDay: ex.scheduledDay || 'Anytime',
          }));
          setSelected(loadedExercises);
        }
      }
    } catch (e: any) {
      Alert.alert('Error', 'Failed to load plan for editing: ' + e.message);
    } finally {
      setLibLoading(false);
    }
  };

  const loadLibrary = async (q = '') => {
    setLibLoading(true);
    try {
      const res = await getExerciseLibrary(token, q);
      setExercises(res.data || []);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLibLoading(false);
    }
  };

  const handleSearchLib = (q: string) => {
    setSearch(q);
    loadLibrary(q);
  };

  const resetNewExercise = () => {
    setNewExercise({
      name: '',
      category: 'General',
      equipment: '',
      muscleGroup: '',
      difficulty: 'Beginner',
      defaultSets: 3,
      equipmentType: 'Strength',
      metricProfile: 'Strength',
      defaultReps: '10',
      defaultRestSeconds: 60,
      instructions: '',
      image: null,
    });
  };

  const handleCreateExercise = async () => {
    if (!token) {
      Alert.alert('Authorization', 'Please log in again to add exercises.');
      return;
    }
    if (!newExercise.name.trim()) {
      Alert.alert('Missing', 'Please enter an exercise name.');
      return;
    }

    setCreatingExercise(true);
    try {
      const response = await createCustomExercise(newExercise, token);
      const created = response.data;
      setExercises((prev) => [created, ...prev]);
      addExercise(created);
      setShowCreateExerciseModal(false);
      resetNewExercise();
      Alert.alert('Success', 'Custom exercise created and added to the plan.');
    } catch (error: any) {
      const message = error instanceof Error ? error.message : 'Failed to create exercise.';
      Alert.alert('Error', message);
    } finally {
      setCreatingExercise(false);
    }
  };

  const addExercise = (ex: Exercise) => {
    if (selected.find((s) => s.exerciseId === ex._id)) {
      Alert.alert('Already added', 'This exercise is already in the plan.');
      return;
    }
    setSelected((prev) => [
      ...prev,
      {
        exerciseId: ex._id,
        name: ex.name,
        equipment: ex.equipment || '',
        equipmentType: (ex.equipmentType || 'Strength') as any,
        metricProfile: (ex.metricProfile || profileFromEquipmentType(ex.equipmentType) || 'Strength') as any,
        muscleGroup: ex.muscleGroup || '',
        difficulty: ex.difficulty,
        sets: Math.max(1, ex.defaultSets || 1),
        reps: ex.defaultReps || '10',
        restSeconds: ex.defaultRestSeconds || 60,
        instructions: ex.instructions || '',
        imageUrl: ex.imageUrl || '',
        targetMetrics: {
          durationMinutes: null,
          sets: ex.defaultSets || 1,
          reps: null,
          weight: null,
          distance: null,
          calories: null,
          avgSpeed: null,
        },
        scheduledDay: 'Anytime',
      },
    ]);
    setShowLibrary(false);
  };

  const removeExercise = (idx: number) => {
    setSelected((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateExField = (idx: number, field: keyof SelectedExercise, value: any) => {
    setSelected((prev) =>
      prev.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex))
    );
  };

  const handleSave = async () => {
    if (!planName.trim()) { Alert.alert('Missing', 'Please enter a plan name.'); return; }
    if (!goal) { Alert.alert('Missing', 'Please select a goal.'); return; }
    if (selected.length === 0) { Alert.alert('Missing', 'Please add at least one exercise.'); return; }
    const weeks = parseInt(durationWeeks, 10);
    if (!weeks || weeks < 1) { Alert.alert('Invalid', 'Duration must be at least 1 week.'); return; }

    setSaving(true);
    try {
      const payload = {
        memberId: memberId as string,
        trainerId,
        planName: planName.trim(),
        description: description.trim(),
        goal,
        difficulty,
        durationWeeks: weeks,
        exercises: selected.map((ex) => ({
          exerciseId: ex.exerciseId,
          equipmentType: ex.equipmentType,
          metricProfile: ex.metricProfile,
          sets: ex.sets,
          reps: ex.reps,
          restSeconds: ex.restSeconds,
          targetMetrics: ex.targetMetrics,
          scheduledDay: ex.scheduledDay || 'Anytime',
        })),
      };

      if (normalizedEditPlanId) {
        // Update existing plan
        await trainerApi.updateWorkoutPlan(normalizedEditPlanId, payload, token);
        Alert.alert('Success', 'Workout plan updated successfully!', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } else {
        // Create new plan
        await createWorkoutPlan(payload, token);
        Alert.alert('Success', 'Workout plan created successfully!', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const DIFF_COLORS: Record<Difficulty, { bg: string; text: string }> = {
    Beginner: { bg: AppColors.successLight, text: AppColors.primaryDark },
    Intermediate: { bg: AppColors.warningLight, text: '#856404' },
    Advanced: { bg: AppColors.dangerLight, text: AppColors.error },
  };

  // ── Step: Details ────────────────────────────────────────────────────
  const renderDetails = () => (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View>
            <Text style={styles.heroEyebrow}>Personalized workout build</Text>
            <Text style={styles.heroTitle}>{planName || 'New Workout Plan'}</Text>
            <Text style={styles.heroSubtitle}>for {memberName || 'member'}</Text>
          </View>
          <View style={styles.heroIconWrap}>
            <MaterialCommunityIcons name="arm-flex" size={28} color={AppColors.primary} />
          </View>
        </View>
        <View style={styles.heroMetaRow}>
          <View style={styles.heroMetaChip}><Text style={styles.heroMetaText}>{goal}</Text></View>
          <View style={styles.heroMetaChip}><Text style={styles.heroMetaText}>{difficulty}</Text></View>
          <View style={styles.heroMetaChip}><Text style={styles.heroMetaText}>{durationWeeks} weeks</Text></View>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Plan Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 8-Week Strength Builder"
          value={planName}
          onChangeText={setPlanName}
          maxLength={120}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Description</Text>
        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          placeholder="Optional overview of this plan…"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={1000}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Goal *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }} contentContainerStyle={{ gap: 8 }}>
          {GOALS.map((g) => (
            <TouchableOpacity
              key={g}
              style={[styles.chip, goal === g && styles.chipActive]}
              onPress={() => setGoal(g)}
            >
              <Text style={[styles.chipText, goal === g && styles.chipTextActive]}>{g}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Difficulty *</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
          {DIFFICULTIES.map((d) => (
            <TouchableOpacity
              key={d}
              style={[styles.chip, difficulty === d && { backgroundColor: DIFF_COLORS[d].bg, borderColor: DIFF_COLORS[d].text }]}
              onPress={() => setDifficulty(d)}
            >
              <Text style={[styles.chipText, difficulty === d && { color: DIFF_COLORS[d].text }]}>{d}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Duration (weeks) *</Text>
        <TextInput
          style={[styles.input, { width: 100 }]}
          keyboardType="numeric"
          value={durationWeeks}
          onChangeText={setDurationWeeks}
          maxLength={2}
        />
      </View>

      <TouchableOpacity style={styles.nextBtn} onPress={() => setStep('exercises')}>
        <Text style={styles.nextBtnText}>Next: Add Exercises →</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  // ── Step: Exercises ──────────────────────────────────────────────────
  const renderExercises = () => (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 100 }}>
        <TouchableOpacity style={styles.addExBtn} onPress={() => setShowLibrary(true)}>
          <MaterialCommunityIcons name="plus-circle" size={20} color={AppColors.primary} />
          <Text style={styles.addExBtnText}>Add from Exercise Library</Text>
        </TouchableOpacity>

        {selected.length === 0 ? (
          <View style={styles.emptyEx}>
            <MaterialCommunityIcons name="dumbbell" size={40} color={AppColors.neutralMedium} />
            <Text style={styles.emptyExText}>No exercises added yet</Text>
          </View>
        ) : (
          selected.map((ex, idx) => (
            <View key={ex.exerciseId} style={styles.exCard}>
              <View style={styles.exCardHeader}>
                <View style={styles.exNum}><Text style={styles.exNumText}>{idx + 1}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.exName}>{ex.name}</Text>
                  <Text style={styles.exMeta}>{ex.muscleGroup}{ex.equipment ? ` · ${ex.equipment}` : ''} · {ex.equipmentType}</Text>
                </View>
                <TouchableOpacity onPress={() => removeExercise(idx)} style={{ padding: 4 }}>
                  <MaterialCommunityIcons name="close-circle" size={20} color={AppColors.error} />
                </TouchableOpacity>
              </View>

              <View style={styles.exFields}>
                <View style={styles.exField}>
                  <Text style={styles.exFieldLabel}>Sets</Text>
                  <TextInput
                    style={styles.exFieldInput}
                    keyboardType="numeric"
                    value={String(ex.sets)}
                    onChangeText={(v) => updateExField(idx, 'sets', Math.max(1, parseInt(v, 10) || 1))}
                  />
                </View>
                <View style={styles.exField}>
                  <Text style={styles.exFieldLabel}>Reps</Text>
                  <TextInput
                    style={styles.exFieldInput}
                    value={ex.reps}
                    onChangeText={(v) => updateExField(idx, 'reps', v)}
                  />
                </View>
                <View style={styles.exField}>
                  <Text style={styles.exFieldLabel}>Rest (s)</Text>
                  <TextInput
                    style={styles.exFieldInput}
                    keyboardType="numeric"
                    value={String(ex.restSeconds)}
                    onChangeText={(v) => updateExField(idx, 'restSeconds', parseInt(v, 10) || 0)}
                  />
                </View>
              </View>

              <View style={styles.scheduleBox}>
                <Text style={styles.metricTitle}>Schedule Day</Text>
                <Text style={styles.metricHint}>Pick when this exercise should appear in the member's weekly plan.</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 8 }}>
                  {SCHEDULE_DAYS.map((day) => (
                    <TouchableOpacity
                      key={`${ex.exerciseId}-${day}`}
                      style={[styles.dayChip, (ex.scheduledDay || 'Anytime') === day && styles.dayChipActive]}
                      onPress={() => updateExField(idx, 'scheduledDay', day as any)}
                    >
                      <Text style={[styles.dayChipText, (ex.scheduledDay || 'Anytime') === day && styles.dayChipTextActive]}>{day}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.metricBox}>
                <Text style={styles.metricTitle}>Expected Performance Targets</Text>
                <Text style={styles.metricHint}>These targets will be used to measure adherence and workout progress.</Text>
                <View style={styles.exFields}>
                  <View style={styles.exField}>
                    <Text style={styles.exFieldLabel}>Target Minutes</Text>
                    <TextInput style={styles.exFieldInput} keyboardType="numeric" value={ex.targetMetrics.durationMinutes != null ? String(ex.targetMetrics.durationMinutes) : ''} onChangeText={(v) => updateExField(idx, 'targetMetrics', { ...ex.targetMetrics, durationMinutes: v ? parseInt(v, 10) || 0 : null })} />
                  </View>
                  {(ex.metricProfile === 'Strength' || ex.metricProfile === 'Mixed') ? (
                    <>
                      <View style={styles.exField}>
                        <Text style={styles.exFieldLabel}>Target Reps</Text>
                        <TextInput style={styles.exFieldInput} keyboardType="numeric" value={ex.targetMetrics.reps != null ? String(ex.targetMetrics.reps) : ''} onChangeText={(v) => updateExField(idx, 'targetMetrics', { ...ex.targetMetrics, reps: v ? parseInt(v, 10) || 0 : null, sets: ex.sets })} />
                      </View>
                      <View style={styles.exField}>
                        <Text style={styles.exFieldLabel}>Target Weight</Text>
                        <TextInput style={styles.exFieldInput} keyboardType="numeric" value={ex.targetMetrics.weight != null ? String(ex.targetMetrics.weight) : ''} onChangeText={(v) => updateExField(idx, 'targetMetrics', { ...ex.targetMetrics, weight: v ? parseFloat(v) || 0 : null, sets: ex.sets })} />
                      </View>
                    </>
                  ) : null}
                  {(ex.metricProfile === 'Cardio' || ex.metricProfile === 'Mixed') ? (
                    <>
                      <View style={styles.exField}>
                        <Text style={styles.exFieldLabel}>Target Distance</Text>
                        <TextInput style={styles.exFieldInput} keyboardType="numeric" value={ex.targetMetrics.distance != null ? String(ex.targetMetrics.distance) : ''} onChangeText={(v) => updateExField(idx, 'targetMetrics', { ...ex.targetMetrics, distance: v ? parseFloat(v) || 0 : null })} />
                      </View>
                      <View style={styles.exField}>
                        <Text style={styles.exFieldLabel}>Target Calories</Text>
                        <TextInput style={styles.exFieldInput} keyboardType="numeric" value={ex.targetMetrics.calories != null ? String(ex.targetMetrics.calories) : ''} onChangeText={(v) => updateExField(idx, 'targetMetrics', { ...ex.targetMetrics, calories: v ? parseInt(v, 10) || 0 : null })} />
                      </View>
                      <View style={styles.exField}>
                        <Text style={styles.exFieldLabel}>Target Avg Speed</Text>
                        <TextInput style={styles.exFieldInput} keyboardType="numeric" value={ex.targetMetrics.avgSpeed != null ? String(ex.targetMetrics.avgSpeed) : ''} onChangeText={(v) => updateExField(idx, 'targetMetrics', { ...ex.targetMetrics, avgSpeed: v ? parseFloat(v) || 0 : null })} />
                      </View>
                    </>
                  ) : null}
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Bottom nav */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.backNavBtn} onPress={() => setStep('details')}>
          <Text style={styles.backNavText}>← Back</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.nextBtn} onPress={() => {
          if (selected.length === 0) { Alert.alert('Missing', 'Add at least one exercise.'); return; }
          setStep('review');
        }}>
          <Text style={styles.nextBtnText}>Review Plan →</Text>
        </TouchableOpacity>
      </View>

      {/* Exercise library modal */}
      <Modal visible={showLibrary} animationType="slide">
        <View style={[styles.libModal, { paddingTop: insets.top }]}>
          <View style={styles.libHeader}>
            <Text style={styles.libTitle}>Exercise Library</Text>
            <TouchableOpacity onPress={() => setShowLibrary(false)}>
              <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 10 }}>
            <TouchableOpacity
              style={[styles.nextBtn, { alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 10 }]}
              onPress={() => setShowCreateExerciseModal(true)}
            >
              <Text style={styles.nextBtnText}>+ Create New Exercise</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.input}
              placeholder="Search exercises…"
              value={search}
              onChangeText={handleSearchLib}
            />
          </View>
          {libLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={AppColors.primary} size="large" />
          ) : (
            <FlatList
              data={exercises}
              keyExtractor={(e) => e._id}
              contentContainerStyle={{ padding: 16, gap: 10 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.libItem, selected.find((s) => s.exerciseId === item._id) && styles.libItemAdded]}
                  onPress={() => addExercise(item)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.libItemName}>{item.name || ''}</Text>
                    <Text style={styles.libItemMeta}>{item.muscleGroup || ''}{item.equipment ? ` · ${item.equipment}` : ''}</Text>
                  </View>
                  <View style={[styles.libDiff, { backgroundColor: DIFF_COLORS[item.difficulty]?.bg || AppColors.neutralLight }]}>
                    <Text style={[styles.libDiffText, { color: DIFF_COLORS[item.difficulty]?.text || AppColors.text }]}>
                      {item.difficulty || ''}
                    </Text>
                  </View>
                  {selected.find((s) => s.exerciseId === item._id)
                    ? <MaterialCommunityIcons name="check-circle" size={20} color={AppColors.primary} />
                    : <MaterialCommunityIcons name="plus-circle-outline" size={20} color={AppColors.textMuted} />
                  }
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={styles.emptyExText}>No exercises found.</Text>}
            />
          )}
        </View>
      </Modal>

      <Modal visible={showCreateExerciseModal} animationType="slide">
        <ScrollView
          style={[styles.libModal, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 24 + insets.bottom }}
        >
          <View style={styles.libHeader}>
            <Text style={styles.libTitle}>Create New Exercise</Text>
            <TouchableOpacity onPress={() => { setShowCreateExerciseModal(false); resetNewExercise(); }}>
              <MaterialCommunityIcons name="close" size={24} color={AppColors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Exercise name"
              value={newExercise.name}
              onChangeText={(value) => setNewExercise((prev) => ({ ...prev, name: value }))}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Muscle Group</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Chest, Back, Legs"
              value={newExercise.muscleGroup}
              onChangeText={(value) => setNewExercise((prev) => ({ ...prev, muscleGroup: value }))}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Equipment</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Dumbbell, Barbell"
              value={newExercise.equipment}
              onChangeText={(value) => setNewExercise((prev) => ({ ...prev, equipment: value }))}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Equipment Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 8 }}>
              {EQUIPMENT_TYPES.map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[styles.chip, (newExercise.equipmentType || 'Strength') === type && styles.chipActive]}
                  onPress={() => setNewExercise((prev) => ({ ...prev, equipmentType: type as any, metricProfile: profileFromEquipmentType(type) as any }))}
                >
                  <Text style={[styles.chipText, (newExercise.equipmentType || 'Strength') === type && styles.chipTextActive]}>{type}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Metric Profile (auto-matched from equipment type)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 8 }}>
              {METRIC_PROFILES.map((profile) => (
                <TouchableOpacity
                  key={profile}
                  style={[styles.chip, (newExercise.metricProfile || profileFromEquipmentType(newExercise.equipmentType) || 'Strength') === profile && styles.chipActive]}
                  disabled
                >
                  <Text style={[styles.chipText, (newExercise.metricProfile || profileFromEquipmentType(newExercise.equipmentType) || 'Strength') === profile && styles.chipTextActive]}>{profile}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text style={[styles.exFieldLabel, { marginTop: 6 }]}>This should match the metrics the member tracks in the active workout screen.</Text>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Difficulty</Text>
            <TextInput
              style={styles.input}
              placeholder="Beginner, Intermediate, Advanced"
              value={newExercise.difficulty}
              onChangeText={(value) => setNewExercise((prev) => ({ ...prev, difficulty: value as any }))}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Sets</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={String(newExercise.defaultSets)}
              onChangeText={(value) => setNewExercise((prev) => ({ ...prev, defaultSets: Math.max(1, parseInt(value, 10) || 1) }))}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Reps</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 8-12"
              value={newExercise.defaultReps}
              onChangeText={(value) => setNewExercise((prev) => ({ ...prev, defaultReps: value }))}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Rest (seconds)</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={String(newExercise.defaultRestSeconds)}
              onChangeText={(value) => setNewExercise((prev) => ({ ...prev, defaultRestSeconds: parseInt(value, 10) || 60 }))}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Instructions</Text>
            <TextInput
              style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
              placeholder="Optional instructions"
              value={newExercise.instructions}
              onChangeText={(value) => setNewExercise((prev) => ({ ...prev, instructions: value }))}
              multiline
            />
          </View>

          <View style={styles.bottomNav}>
            <TouchableOpacity style={styles.backNavBtn} onPress={() => { setShowCreateExerciseModal(false); resetNewExercise(); }}>
              <Text style={styles.backNavText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.nextBtn, creatingExercise && { opacity: 0.7 }]} onPress={handleCreateExercise} disabled={creatingExercise}>
              {creatingExercise ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.nextBtnText}>Create Exercise</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </Modal>
    </View>
  );

  // ── Step: Review ─────────────────────────────────────────────────────
  const renderReview = () => (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <View style={styles.reviewCard}>
        <Text style={styles.reviewTitle}>{planName}</Text>
        <Text style={styles.reviewSub}>For: {memberName || 'Member'}</Text>
        {description ? <Text style={styles.reviewDesc}>{description}</Text> : null}
        <View style={styles.reviewMeta}>
          <Text style={styles.reviewMetaItem}>🎯 {goal}</Text>
          <Text style={styles.reviewMetaItem}>📅 {durationWeeks} weeks</Text>
          <Text style={styles.reviewMetaItem}>💪 {difficulty}</Text>
        </View>
      </View>

      <Text style={styles.reviewSectionTitle}>{selected.length} Exercises</Text>
      {selected.map((ex, i) => (
        <View key={ex.exerciseId} style={styles.reviewExRow}>
          <View style={styles.exNum}><Text style={styles.exNumText}>{i + 1}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.exName}>{ex.name}</Text>
            <Text style={styles.exMeta}>{ex.sets} sets × {ex.reps} reps · {ex.restSeconds}s rest</Text>
          </View>
        </View>
      ))}

      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.backNavBtn} onPress={() => setStep('exercises')}>
          <Text style={styles.backNavText}>← Back</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.nextBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
          {saving
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.nextBtnText}>✓ Save Plan</Text>
          }
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => step === 'details' ? router.back() : setStep(step === 'review' ? 'exercises' : 'details')} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={AppColors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Workout Plan</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Step indicator */}
      <View style={styles.stepBar}>
        {(['details', 'exercises', 'review'] as const).map((s, i) => (
          <View key={s} style={styles.stepItem}>
            <View style={[styles.stepDot, step === s && styles.stepDotActive, ['exercises', 'review'].includes(step) && s === 'details' && styles.stepDotDone, step === 'review' && s === 'exercises' && styles.stepDotDone]}>
              <Text style={[styles.stepDotText, (step === s || (['exercises', 'review'].includes(step) && s === 'details') || (step === 'review' && s === 'exercises')) && { color: '#fff' }]}>{i + 1}</Text>
            </View>
            <Text style={[styles.stepLabel, step === s && { color: AppColors.primary }]}>{s.charAt(0).toUpperCase() + s.slice(1)}</Text>
          </View>
        ))}
      </View>

      {step === 'details' && renderDetails()}
      {step === 'exercises' && renderExercises()}
      {step === 'review' && renderReview()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  headerBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: AppColors.neutralMedium,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  stepBar: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    gap: 24, paddingVertical: 12, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: AppColors.neutralMedium,
  },
  stepItem: { alignItems: 'center', gap: 4 },
  stepDot: {
    width: 26, height: 26, borderRadius: 13, borderWidth: 2,
    borderColor: AppColors.neutralMedium, justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#fff',
  },
  stepDotActive: { borderColor: AppColors.primary, backgroundColor: AppColors.primary },
  stepDotDone: { borderColor: AppColors.primaryDark, backgroundColor: AppColors.primaryDark },
  stepDotText: { fontSize: 12, fontWeight: '700', color: AppColors.textMuted },
  stepLabel: { fontSize: 11, color: AppColors.textMuted, fontWeight: '600' },
  infoBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: AppColors.primaryLight, borderRadius: 12, padding: 12,
  },
  infoBoxText: { fontSize: 14, color: AppColors.primaryDark },
  fieldGroup: { gap: 4 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: AppColors.text },
  input: {
    borderWidth: 1, borderColor: AppColors.neutralMedium, borderRadius: 12,
    padding: 12, fontSize: 14, color: AppColors.text, backgroundColor: '#fff',
  },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: AppColors.neutralMedium, backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  chipText: { fontSize: 13, color: AppColors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  nextBtn: {
    flex: 1, backgroundColor: AppColors.primary, borderRadius: 14,
    paddingVertical: 14, alignItems: 'center', justifyContent: 'center',
  },
  nextBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  addExBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed',
    borderColor: AppColors.primary, padding: 14,
  },
  addExBtnText: { color: AppColors.primary, fontWeight: '700', fontSize: 15 },
  emptyEx: { alignItems: 'center', marginTop: 40, gap: 10 },
  emptyExText: { color: AppColors.textMuted, fontSize: 14 },
  exCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
  },
  exCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  exNum: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: AppColors.primaryLight, justifyContent: 'center', alignItems: 'center',
  },
  exNumText: { fontSize: 12, fontWeight: '800', color: AppColors.primaryDark },
  exName: { fontSize: 14, fontWeight: '700', color: AppColors.text },
  exMeta: { fontSize: 12, color: AppColors.textMuted, marginTop: 2 },
  exFields: { flexDirection: 'row', gap: 10 },
  exField: { flex: 1, gap: 4 },
  exFieldLabel: { fontSize: 11, color: AppColors.textMuted, fontWeight: '600' },
  exFieldInput: {
    borderWidth: 1, borderColor: AppColors.neutralMedium, borderRadius: 8,
    padding: 8, fontSize: 14, textAlign: 'center', backgroundColor: AppColors.neutralLight,
  },
  bottomNav: { flexDirection: 'row', gap: 12, padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: AppColors.neutralMedium },
  backNavBtn: {
    paddingHorizontal: 20, paddingVertical: 14, borderRadius: 14,
    borderWidth: 1, borderColor: AppColors.neutralMedium, justifyContent: 'center',
  },
  backNavText: { fontWeight: '700', color: AppColors.textSecondary },
  libModal: { flex: 1, backgroundColor: AppColors.background },
  libHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: AppColors.neutralMedium,
  },
  libTitle: { fontSize: 18, fontWeight: '700', color: AppColors.text },
  libItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff', borderRadius: 12, padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  libItemAdded: { borderWidth: 1, borderColor: AppColors.primary },
  libItemName: { fontSize: 14, fontWeight: '700', color: AppColors.text },
  libItemMeta: { fontSize: 12, color: AppColors.textMuted, marginTop: 2 },
  libDiff: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  libDiffText: { fontSize: 11, fontWeight: '700' },
  metricBox: { backgroundColor: '#f8fafc', borderRadius: 12, padding: 12, marginTop: 10 },
  metricTitle: { fontSize: 13, fontWeight: '800', color: AppColors.text },
  metricHint: { fontSize: 12, color: AppColors.textMuted, marginTop: 4, marginBottom: 10 },
  reviewCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  reviewTitle: { fontSize: 20, fontWeight: '800', color: AppColors.text },
  reviewSub: { fontSize: 13, color: AppColors.textMuted, marginTop: 4 },
  reviewDesc: { fontSize: 13, color: AppColors.textSecondary, marginTop: 8, lineHeight: 18 },
  reviewMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  reviewMetaItem: { fontSize: 13, color: AppColors.textSecondary, fontWeight: '600' },
  reviewSectionTitle: { fontSize: 15, fontWeight: '700', color: AppColors.text },
  reviewExRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff', borderRadius: 12, padding: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
});
