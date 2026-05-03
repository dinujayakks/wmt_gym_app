import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  createCustomFood,
  createMealPlan,
  getFoodLibrary,
  getMealPlansForMember,
  type Food,
  type MealDifficulty,
  type MealPlan,
  type MealSlot,
} from '@/lib/meal-plan-api';
import { trainerApi } from '@/lib/trainer-api';
import { AppColors } from '@/constants/theme';

type SelectedFood = {
  key: string;
  foodId: string;
  name: string;
  servingText: string;
  category: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  imageUrl: string;
};

type EditableMeal = {
  key: string;
  name: string;
  timeLabel: string;
  foods: SelectedFood[];
};

const GOALS = ['Weight Loss', 'Muscle Gain', 'Maintenance', 'Athletic Performance', 'Balanced Nutrition'];
const DIFFICULTIES: MealDifficulty[] = ['Beginner', 'Moderate', 'Advanced'];
const DEFAULT_MEALS = [
  { name: 'Breakfast', timeLabel: '08:00 AM' },
  { name: 'Lunch', timeLabel: '12:30 PM' },
  { name: 'Dinner', timeLabel: '07:00 PM' },
];

function totalsForMeals(meals: EditableMeal[]) {
  return meals.reduce(
    (acc, meal) => {
      meal.foods.forEach((food) => {
        acc.calories += Number(food.calories || 0);
        acc.protein += Number(food.protein || 0);
        acc.carbs += Number(food.carbs || 0);
        acc.fat += Number(food.fat || 0);
      });
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export default function TrainerMealPlanPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { memberId, memberName, editPlanId } = useLocalSearchParams<{ memberId: string; memberName?: string; editPlanId?: string }>();
  const normalizedMemberId = Array.isArray(memberId) ? memberId[0] : memberId;
  const normalizedMemberName = Array.isArray(memberName) ? memberName[0] : memberName;
  const normalizedEditPlanId = Array.isArray(editPlanId) ? editPlanId[0] : editPlanId;
  const authState = getAuthState();
  const token = authState?.token || '';

  const [member, setMember] = useState<any>(null);
  const [existingPlans, setExistingPlans] = useState<MealPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [foods, setFoods] = useState<Food[]>([]);
  const [foodLoading, setFoodLoading] = useState(false);
  const [foodSearch, setFoodSearch] = useState('');
  const [foodModalVisible, setFoodModalVisible] = useState(false);
  const [activeMealKey, setActiveMealKey] = useState<string | null>(null);
  const [creatingFood, setCreatingFood] = useState(false);

  const [planName, setPlanName] = useState('');
  const [description, setDescription] = useState('');
  const [goal, setGoal] = useState('Weight Loss');
  const [difficulty, setDifficulty] = useState<MealDifficulty>('Beginner');
  const [durationWeeks, setDurationWeeks] = useState('4');
  const [meals, setMeals] = useState<EditableMeal[]>(
    DEFAULT_MEALS.map((meal, i) => ({ key: `meal-${i + 1}`, ...meal, foods: [] }))
  );

  const [customFood, setCustomFood] = useState({
    name: '', category: 'General', servingText: '', calories: '', protein: '', carbs: '', fat: '',
  });

  const totalMacros = useMemo(() => totalsForMeals(meals), [meals]);

  const loadData = useCallback(async () => {
    if (!token || !normalizedMemberId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [memberData, planRes] = await Promise.all([
        trainerApi.getMemberProfile(normalizedMemberId, token),
        getMealPlansForMember(normalizedMemberId, token, 'all').catch(() => ({ data: [] })),
      ]);
      setMember(memberData);
      setExistingPlans(planRes.data || []);
      
      // If editing an existing plan, load it
      if (normalizedEditPlanId) {
        const planToEdit = planRes.data?.find((p: any) => p._id === normalizedEditPlanId);
        if (planToEdit) {
          setPlanName(planToEdit.name || '');
          setDescription(planToEdit.description || '');
          setGoal(planToEdit.goal || 'Weight Loss');
          setDifficulty(planToEdit.difficulty || 'Beginner');
          setDurationWeeks(String(planToEdit.durationWeeks || 4));
          
          // Convert meals from the plan to editable format
          if (planToEdit.meals && Array.isArray(planToEdit.meals)) {
            setMeals(planToEdit.meals.map((meal: any, i: number) => ({
              key: `meal-${i + 1}`,
              name: meal.name || '',
              timeLabel: meal.timeLabel || '',
              foods: (meal.foods || []).map((food: any, j: number) => ({
                key: `${food.foodId || j}-${Date.now()}`,
                foodId: food.foodId || '',
                name: food.name || '',
                servingText: food.servingText || '',
                category: food.category || '',
                calories: Number(food.calories || 0),
                protein: Number(food.protein || 0),
                carbs: Number(food.carbs || 0),
                fat: Number(food.fat || 0),
                imageUrl: food.imageUrl || '',
              })),
            })));
          }
        }
      } else if (!planName) {
        const displayName = memberData?.name || normalizedMemberName || 'Member';
        setPlanName(`${displayName.split(' ')[0]}'s Meal Plan`);
      }
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to load member data');
    } finally {
      setLoading(false);
    }
  }, [normalizedMemberId, normalizedMemberName, normalizedEditPlanId, planName, token]);

  const loadFoods = useCallback(async () => {
    if (!token) return;
    setFoodLoading(true);
    try {
      const res = await getFoodLibrary(token, foodSearch.trim());
      setFoods(res.data || []);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to load food library');
    } finally {
      setFoodLoading(false);
    }
  }, [foodSearch, token]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { loadFoods(); }, [loadFoods]);

  const addMealSlot = () => {
    setMeals((prev) => [
      ...prev,
      { key: `meal-${Date.now()}`, name: `Meal ${prev.length + 1}`, timeLabel: '', foods: [] },
    ]);
  };

  const updateMeal = (key: string, patch: Partial<EditableMeal>) => {
    setMeals((prev) => prev.map((meal) => (meal.key === key ? { ...meal, ...patch } : meal)));
  };

  const removeMeal = (key: string) => {
    setMeals((prev) => prev.filter((meal) => meal.key !== key));
  };

  const openFoodPicker = (mealKey: string) => {
    setActiveMealKey(mealKey);
    setFoodModalVisible(true);
  };

  const addFoodToMeal = (food: Food) => {
    if (!activeMealKey) return;
    const selected: SelectedFood = {
      key: `${food._id}-${Date.now()}`,
      foodId: food._id,
      name: food.name,
      servingText: food.servingText,
      category: food.category,
      calories: Number(food.calories || 0),
      protein: Number(food.protein || 0),
      carbs: Number(food.carbs || 0),
      fat: Number(food.fat || 0),
      imageUrl: food.imageUrl || '',
    };
    setMeals((prev) => prev.map((meal) => {
      if (meal.key !== activeMealKey) return meal;
      return { ...meal, foods: [...meal.foods, selected] };
    }));
    setFoodModalVisible(false);
  };

  const removeFoodFromMeal = (mealKey: string, foodKey: string) => {
    setMeals((prev) => prev.map((meal) => (
      meal.key === mealKey ? { ...meal, foods: meal.foods.filter((food) => food.key !== foodKey) } : meal
    )));
  };

  const handleCreateCustomFood = async () => {
    if (!token) return;
    if (!customFood.name.trim()) {
      Alert.alert('Food name required', 'Please enter a food name.');
      return;
    }
    setCreatingFood(true);
    try {
      const res = await createCustomFood({
        name: customFood.name.trim(),
        category: customFood.category.trim() || 'General',
        servingText: customFood.servingText.trim(),
        calories: Number(customFood.calories || 0),
        protein: Number(customFood.protein || 0),
        carbs: Number(customFood.carbs || 0),
        fat: Number(customFood.fat || 0),
        image: null,
      }, token);
      setFoodSearch('');
      setFoods((prev) => {
        const next = [res.data, ...prev.filter((item) => item._id !== res.data._id)];
        return next;
      });
      setCustomFood({ name: '', category: 'General', servingText: '', calories: '', protein: '', carbs: '', fat: '' });
      if (activeMealKey) {
        const createdFood = res.data as any;
        const selected = {
          key: `${createdFood._id}-${Date.now()}`,
          foodId: createdFood._id,
          name: createdFood.name,
          servingText: createdFood.servingText,
          category: createdFood.category,
          calories: Number(createdFood.calories || 0),
          protein: Number(createdFood.protein || 0),
          carbs: Number(createdFood.carbs || 0),
          fat: Number(createdFood.fat || 0),
          imageUrl: createdFood.imageUrl || '',
        };
        setMeals((prev) => prev.map((meal) => meal.key === activeMealKey ? { ...meal, foods: [...meal.foods, selected] } : meal));
      }
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to create food');
    } finally {
      setCreatingFood(false);
    }
  };

  const handleSave = async () => {
    if (!token || !normalizedMemberId) return;
    if (!planName.trim()) {
      Alert.alert('Plan name required', 'Please enter a plan name.');
      return;
    }
    if (meals.length === 0 || meals.every((meal) => meal.foods.length === 0)) {
      Alert.alert('Add foods', 'Please add at least one food item to the plan.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        memberId: normalizedMemberId,
        trainerId: String(authState?.user?.id || authState?.user?._id || ''),
        planName: planName.trim(),
        description: description.trim(),
        goal,
        difficulty,
        durationWeeks: Number(durationWeeks || 4),
        meals: meals
          .filter((meal) => meal.name.trim())
          .map((meal): MealSlot => ({
            name: meal.name.trim(),
            timeLabel: meal.timeLabel.trim(),
            foods: meal.foods.map((food) => ({
              foodId: food.foodId,
              name: food.name,
              servingText: food.servingText,
              category: food.category,
              calories: Number(food.calories || 0),
              protein: Number(food.protein || 0),
              carbs: Number(food.carbs || 0),
              fat: Number(food.fat || 0),
              imageUrl: food.imageUrl || '',
            })),
          })),
      };

      if (normalizedEditPlanId) {
        // Update existing plan
        await trainerApi.updateMealPlan(normalizedEditPlanId, payload, token);
        Alert.alert('Success', 'Meal plan updated successfully.');
      } else {
        // Create new plan
        await createMealPlan(payload, token);
        Alert.alert('Success', 'Meal plan saved successfully.');
      }
      router.back();
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to save meal plan');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={AppColors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={AppColors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Create Meal Plan</Text>
          <Text style={styles.headerSub}>{member?.name || normalizedMemberName || 'Member'}</Text>
        </View>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Plan Details</Text>
          <TextInput style={styles.input} value={planName} onChangeText={setPlanName} placeholder="Plan name" />
          <TextInput style={[styles.input, styles.textarea]} value={description} onChangeText={setDescription} placeholder="Description" multiline />
          <Text style={styles.label}>Goal</Text>
          <View style={styles.chipRow}>
            {GOALS.map((item) => (
              <TouchableOpacity key={item} style={[styles.chip, goal === item && styles.chipActive]} onPress={() => setGoal(item)}>
                <Text style={[styles.chipText, goal === item && styles.chipTextActive]}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Difficulty</Text>
          <View style={styles.chipRow}>
            {DIFFICULTIES.map((item) => (
              <TouchableOpacity key={item} style={[styles.chip, difficulty === item && styles.chipActive]} onPress={() => setDifficulty(item)}>
                <Text style={[styles.chipText, difficulty === item && styles.chipTextActive]}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput style={styles.input} value={durationWeeks} onChangeText={setDurationWeeks} placeholder="Duration weeks" keyboardType="number-pad" />
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}><Text style={styles.summaryNum}>{Math.round(totalMacros.calories)}</Text><Text style={styles.summaryLabel}>kcal/day</Text></View>
          <View style={styles.summaryCard}><Text style={styles.summaryNum}>{Math.round(totalMacros.protein)}g</Text><Text style={styles.summaryLabel}>Protein</Text></View>
          <View style={styles.summaryCard}><Text style={styles.summaryNum}>{Math.round(totalMacros.carbs)}g</Text><Text style={styles.summaryLabel}>Carbs</Text></View>
          <View style={styles.summaryCard}><Text style={styles.summaryNum}>{Math.round(totalMacros.fat)}g</Text><Text style={styles.summaryLabel}>Fat</Text></View>
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Meal Slots</Text>
            <TouchableOpacity onPress={addMealSlot} style={styles.inlineAction}><MaterialCommunityIcons name="plus" size={18} color={AppColors.primaryDark} /><Text style={styles.inlineActionText}>Add meal</Text></TouchableOpacity>
          </View>

          {meals.map((meal) => (
            <View key={meal.key} style={styles.mealCard}>
              <View style={styles.rowBetween}>
                <TextInput style={[styles.input, { flex: 1, marginBottom: 0 }]} value={meal.name} onChangeText={(text) => updateMeal(meal.key, { name: text })} placeholder="Meal name" />
                <TouchableOpacity onPress={() => removeMeal(meal.key)} style={styles.iconBtn}><MaterialCommunityIcons name="trash-can-outline" size={18} color={AppColors.error} /></TouchableOpacity>
              </View>
              <TextInput style={styles.input} value={meal.timeLabel} onChangeText={(text) => updateMeal(meal.key, { timeLabel: text })} placeholder="Time label e.g. 08:00 AM" />

              {meal.foods.map((food) => (
                <View key={food.key} style={styles.foodRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.foodName}>{food.name}</Text>
                    <Text style={styles.foodMeta}>{food.servingText || food.category || 'Food'} · {food.calories} kcal</Text>
                  </View>
                  <Text style={styles.foodMacros}>P {food.protein} · C {food.carbs} · F {food.fat}</Text>
                  <TouchableOpacity onPress={() => removeFoodFromMeal(meal.key, food.key)} style={styles.iconBtn}><MaterialCommunityIcons name="close" size={18} color={AppColors.textMuted} /></TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity style={styles.addFoodBtn} onPress={() => openFoodPicker(meal.key)}>
                <MaterialCommunityIcons name="food-apple-outline" size={18} color={AppColors.primaryDark} />
                <Text style={styles.addFoodBtnText}>Add food from library</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Existing Plans</Text>
          {existingPlans.length === 0 ? (
            <Text style={styles.emptyText}>No plans created yet for this member.</Text>
          ) : existingPlans.slice(0, 3).map((plan) => (
            <View key={plan._id} style={styles.existingPlanRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.foodName}>{plan.planName}</Text>
                <Text style={styles.foodMeta}>{plan.goal} · {plan.durationWeeks} weeks · {plan.status}</Text>
              </View>
              <Text style={styles.planCode}>{plan.planCode}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <Modal visible={foodModalVisible} transparent animationType="slide" onRequestClose={() => setFoodModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Food Library</Text>
            <TextInput style={styles.input} value={foodSearch} onChangeText={setFoodSearch} placeholder="Search foods" />
            {foodLoading ? <ActivityIndicator color={AppColors.primary} /> : (
              <FlatList
                data={foods}
                keyExtractor={(item) => item._id}
                style={{ maxHeight: 280 }}
                renderItem={({ item }) => (
                  <TouchableOpacity style={styles.libraryRow} onPress={() => addFoodToMeal(item)}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.foodName}>{item.name}</Text>
                      <Text style={styles.foodMeta}>{item.servingText || item.category} · {item.calories} kcal</Text>
                    </View>
                    <Text style={styles.foodMacros}>P {item.protein} · C {item.carbs} · F {item.fat}</Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={<Text style={styles.emptyText}>No foods found.</Text>}
              />
            )}

            <View style={styles.divider} />
            <Text style={styles.sectionTitle}>Create Custom Food</Text>
            <TextInput style={styles.input} value={customFood.name} onChangeText={(t) => setCustomFood((p) => ({ ...p, name: t }))} placeholder="Food name" />
            <TextInput style={styles.input} value={customFood.category} onChangeText={(t) => setCustomFood((p) => ({ ...p, category: t }))} placeholder="Category" />
            <TextInput style={styles.input} value={customFood.servingText} onChangeText={(t) => setCustomFood((p) => ({ ...p, servingText: t }))} placeholder="Serving" />
            <View style={styles.macroInputsRow}>
              <TextInput style={[styles.input, styles.smallInput]} value={customFood.calories} onChangeText={(t) => setCustomFood((p) => ({ ...p, calories: t }))} placeholder="kcal" keyboardType="number-pad" />
              <TextInput style={[styles.input, styles.smallInput]} value={customFood.protein} onChangeText={(t) => setCustomFood((p) => ({ ...p, protein: t }))} placeholder="Protein" keyboardType="number-pad" />
              <TextInput style={[styles.input, styles.smallInput]} value={customFood.carbs} onChangeText={(t) => setCustomFood((p) => ({ ...p, carbs: t }))} placeholder="Carbs" keyboardType="number-pad" />
              <TextInput style={[styles.input, styles.smallInput]} value={customFood.fat} onChangeText={(t) => setCustomFood((p) => ({ ...p, fat: t }))} placeholder="Fat" keyboardType="number-pad" />
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setFoodModalVisible(false)}><Text style={styles.cancelBtnText}>Close</Text></TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreateCustomFood} disabled={creatingFood}><Text style={styles.submitBtnText}>{creatingFood ? 'Creating...' : 'Create Food'}</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: AppColors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: AppColors.neutralMedium, backgroundColor: '#fff',
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: AppColors.text },
  headerSub: { fontSize: 13, color: AppColors.textMuted, marginTop: 2 },
  saveBtn: { backgroundColor: AppColors.primary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  saveBtnText: { color: AppColors.white, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 10, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: AppColors.text },
  label: { fontSize: 13, fontWeight: '700', color: AppColors.textSecondary, marginTop: 4 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: AppColors.neutralMedium, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, color: AppColors.text, marginBottom: 8 },
  textarea: { minHeight: 90, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: AppColors.neutralMedium, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff' },
  chipActive: { backgroundColor: AppColors.primaryLight, borderColor: AppColors.primary },
  chipText: { color: AppColors.textSecondary, fontWeight: '600', fontSize: 12 },
  chipTextActive: { color: AppColors.primaryDark },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCard: { flexGrow: 1, minWidth: '22%', backgroundColor: '#fff', borderRadius: 14, padding: 12, alignItems: 'center' },
  summaryNum: { fontSize: 18, fontWeight: '800', color: AppColors.primaryDark },
  summaryLabel: { fontSize: 11, color: AppColors.textMuted, marginTop: 3 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  inlineActionText: { color: AppColors.primaryDark, fontWeight: '700' },
  mealCard: { borderWidth: 1, borderColor: AppColors.neutralMedium, borderRadius: 14, padding: 12, gap: 8 },
  iconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  addFoodBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, backgroundColor: AppColors.primaryLight, padding: 12, justifyContent: 'center' },
  addFoodBtnText: { color: AppColors.primaryDark, fontWeight: '700' },
  foodRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  foodName: { fontSize: 14, fontWeight: '700', color: AppColors.text },
  foodMeta: { fontSize: 12, color: AppColors.textMuted, marginTop: 2 },
  foodMacros: { fontSize: 11, color: AppColors.textSecondary, fontWeight: '600' },
  emptyText: { fontSize: 13, color: AppColors.textMuted },
  existingPlanRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: AppColors.neutralMedium, paddingTop: 10 },
  planCode: { fontSize: 11, color: AppColors.textMuted, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, maxHeight: '86%' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: AppColors.text, marginBottom: 10 },
  libraryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: AppColors.neutralMedium },
  divider: { height: 1, backgroundColor: AppColors.neutralMedium, marginVertical: 12 },
  macroInputsRow: { flexDirection: 'row', gap: 8 },
  smallInput: { flex: 1 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: AppColors.neutralMedium, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: AppColors.textSecondary, fontWeight: '700' },
  submitBtn: { flex: 1, backgroundColor: AppColors.primary, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: '700' },
});
