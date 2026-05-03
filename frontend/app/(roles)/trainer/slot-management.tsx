import React, { useCallback, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  FlatList,
  TextInput,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router';
import { getAuthState } from '@/lib/auth-state';
import { bookingApi, BookingSlot, UnavailableWindow } from '@/lib/booking-api';
import { AppColors } from '@/constants/theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SectionHeader, SurfaceCard, PrimaryWideButton } from '@/components/ui/trainer-dashboard';

type TrainerSlotView = BookingSlot & {
  availabilityStatus?: 'available' | 'occupied';
  blockedBy?: 'session' | 'booking' | null;
};

const getTomorrowDate = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + 1);
  return date;
};

export default function TrainerSlotManagementPage() {
  const token = getAuthState().token;
  const tomorrowDate = getTomorrowDate();
  const [date, setDate] = useState(tomorrowDate);
  const [slots, setSlots] = useState<TrainerSlotView[]>([]);
  const [unavailableWindows, setUnavailableWindows] = useState<UnavailableWindow[]>([]);
  const [loading, setLoading] = useState(false);
  const [creatingManual, setCreatingManual] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingSlotId, setSavingSlotId] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showUpdateDefaults, setShowUpdateDefaults] = useState(false);
  const [maxSlotsInput, setMaxSlotsInput] = useState('3');
  const [slotDurationMinutesInput, setSlotDurationMinutesInput] = useState('60');
  const [manualStartTime, setManualStartTime] = useState('09:00');
  const [manualEndTime, setManualEndTime] = useState('10:00');
  const [autoStartTime, setAutoStartTime] = useState('');
  const [autoEndTime, setAutoEndTime] = useState('');
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editDuration, setEditDuration] = useState('60');

  const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const timeToMinutes = (value: string) => {
    if (!/^\d{2}:\d{2}$/.test(value)) return null;
    const [hours, minutes] = value.split(':').map(Number);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  };

  const getOccupiedState = (slot: TrainerSlotView) =>
    slot.availabilityStatus === 'occupied' || slot.isBooked || slot.status === 'booked';

  const summary = useMemo(() => {
    const occupied = slots.filter((slot) => getOccupiedState(slot)).length;
    const available = slots.length - occupied;
    return {
      total: slots.length,
      available,
      occupied,
    };
  }, [slots]);

  const loadSlots = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const response = await bookingApi.getTrainerSlots('self', formatDate(date), token);
      setSlots(response.slots || []);
      setUnavailableWindows(response.unavailableWindows || []);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load slots';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }, [date, token]);

  useFocusEffect(
    useCallback(() => {
      loadSlots();
    }, [loadSlots])
  );

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (selectedDate) {
      if (selectedDate < tomorrowDate) {
        Alert.alert('Invalid Date', 'You can manage slots starting from tomorrow only.');
        setDate(tomorrowDate);
        setShowDatePicker(false);
        return;
      }
      setDate(selectedDate);
    }
    setShowDatePicker(false);
  };

  const handleUpdateDefaultValues = () => {
    const maxSlots = Number(maxSlotsInput);
    const slotDurationMinutes = Number(slotDurationMinutesInput);

    if (!Number.isInteger(maxSlots) || maxSlots <= 0) {
      Alert.alert('Error', 'Please enter a valid maximum slots value.');
      return;
    }

    if (!Number.isInteger(slotDurationMinutes) || slotDurationMinutes <= 0) {
      Alert.alert('Error', 'Please enter a valid slot duration in minutes.');
      return;
    }

    setShowUpdateDefaults(false);
    Alert.alert('Updated', 'Default slot values updated successfully.');
  };

  const handleCreateManualSlot = async () => {
    if (!token) return;

    const start = timeToMinutes(manualStartTime.trim());
    const end = timeToMinutes(manualEndTime.trim());

    if (start === null || end === null || end <= start) {
      Alert.alert('Error', 'Enter valid start and end time in HH:mm format.');
      return;
    }

    try {
      setCreatingManual(true);
      await bookingApi.createTrainerSlots(
        formatDate(date),
        [
          {
            startTime: manualStartTime.trim(),
            endTime: manualEndTime.trim(),
            slotDurationMinutes: end - start,
          },
        ],
        token
      );
      Alert.alert('Success', 'Manual slot created successfully.');
      await loadSlots();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create slot';
      Alert.alert('Error', message);
    } finally {
      setCreatingManual(false);
    }
  };

  const handleGenerateSlots = async () => {
    if (!token) return;

    const maxSlots = Number(maxSlotsInput);
    const slotDurationMinutes = Number(slotDurationMinutesInput);
    if (!Number.isInteger(maxSlots) || maxSlots <= 0) {
      Alert.alert('Error', 'Please enter a valid max slot count.');
      return;
    }

    if (!Number.isInteger(slotDurationMinutes) || slotDurationMinutes <= 0) {
      Alert.alert('Error', 'Please enter a valid slot duration in minutes.');
      return;
    }

    const trimmedAutoStart = autoStartTime.trim();
    const trimmedAutoEnd = autoEndTime.trim();
    if ((trimmedAutoStart && !trimmedAutoEnd) || (!trimmedAutoStart && trimmedAutoEnd)) {
      Alert.alert('Error', 'Provide both auto-generate start and end time, or keep both empty.');
      return;
    }

    if (trimmedAutoStart && trimmedAutoEnd) {
      const start = timeToMinutes(trimmedAutoStart);
      const end = timeToMinutes(trimmedAutoEnd);
      if (start === null || end === null || end <= start) {
        Alert.alert('Error', 'Auto-generate start/end must be valid HH:mm times.');
        return;
      }
    }

    try {
      setGenerating(true);
      const result = await bookingApi.generateTrainerSlots(
        formatDate(date),
        slotDurationMinutes,
        maxSlots,
        token,
        {
          replaceExisting: true,
          windowStartTime: trimmedAutoStart || undefined,
          windowEndTime: trimmedAutoEnd || undefined,
        }
      );
      Alert.alert('Success', result.message || 'Slots created successfully');
      await loadSlots();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create slots';
      Alert.alert('Error', message);
    } finally {
      setGenerating(false);
    }
  };

  const startEditSlot = (slot: TrainerSlotView) => {
    setEditingSlotId(slot._id);
    setEditStartTime(slot.startTime);
    setEditEndTime(slot.endTime);
    setEditDuration(String(slot.slotDurationMinutes || 60));
  };

  const cancelEditSlot = () => {
    setEditingSlotId(null);
    setEditStartTime('');
    setEditEndTime('');
    setEditDuration('60');
  };

  const handleUpdateSlot = async (slotId: string) => {
    if (!token) return;

    const start = timeToMinutes(editStartTime.trim());
    const end = timeToMinutes(editEndTime.trim());
    const duration = Number(editDuration);

    if (start === null || end === null || end <= start) {
      Alert.alert('Error', 'Enter valid start/end time in HH:mm format.');
      return;
    }

    if (!Number.isInteger(duration) || duration <= 0) {
      Alert.alert('Error', 'Enter a valid duration in minutes.');
      return;
    }

    try {
      setSavingSlotId(slotId);
      await bookingApi.updateSlot(
        slotId,
        {
          startTime: editStartTime.trim(),
          endTime: editEndTime.trim(),
          slotDurationMinutes: duration,
        },
        token
      );
      cancelEditSlot();
      await loadSlots();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update slot';
      Alert.alert('Error', message);
    } finally {
      setSavingSlotId(null);
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (!token) return;

    Alert.alert('Delete Slot', 'Are you sure you want to delete this slot?', [
      { text: 'Cancel' },
      {
        text: 'Delete',
        onPress: async () => {
          try {
            await bookingApi.deleteSlot(slotId, token);
            await loadSlots();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete slot');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 100 }}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Slot Management</Text>
          <Text style={styles.headerSubtitle}>Create and manage your available slots</Text>
        </View>
        <View style={styles.headerIcon}>
          <MaterialCommunityIcons name="calendar-multiple-check" size={32} color={AppColors.primary} />
        </View>
      </View>

      {/* Date Selector */}
      <View style={styles.contentWrap}>
        <SectionHeader title="Select Date" />
        <TouchableOpacity
          style={styles.datePicker}
          onPress={() => setShowDatePicker(true)}
        >
          <MaterialCommunityIcons name="calendar" size={20} color={AppColors.primary} />
          <Text style={styles.datePickerText}>{formatDate(date)}</Text>
        </TouchableOpacity>

        {showDatePicker && (
          <DateTimePicker
            value={date}
            mode="date"
            display="spinner"
            minimumDate={tomorrowDate}
            onChange={handleDateChange}
          />
        )}

        <SectionHeader title="Unavailable Time (Booked + Scheduled)" />
        <SurfaceCard>
          {unavailableWindows.length === 0 ? (
            <Text style={styles.placeholderText}>No blocked windows for this date.</Text>
          ) : (
            unavailableWindows.map((window, index) => (
              <View key={`${window.startTime}-${window.endTime}-${index}`} style={styles.unavailableRow}>
                <View style={styles.unavailableIconWrap}>
                  <MaterialCommunityIcons
                    name={window.reason === 'trainer_session' ? 'calendar-clock' : 'account-clock'}
                    size={16}
                    color={window.reason === 'trainer_session' ? '#b45309' : '#1d4ed8'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.unavailableTime}>{window.startTime} - {window.endTime}</Text>
                  <Text style={styles.unavailableReason}>{window.label}</Text>
                </View>
              </View>
            ))
          )}
        </SurfaceCard>

        <SurfaceCard>
          <Text style={styles.formTitle}>Default Slot Values</Text>
          <Text style={styles.formHint}>Current duration of one slot and the maximum slots a member can book.</Text>
          <View style={styles.defaultValueRow}>
            <Text style={styles.defaultValueLabel}>Duration Per Slot</Text>
            <Text style={styles.defaultValueText}>{slotDurationMinutesInput} minutes</Text>
          </View>
          <View style={styles.defaultValueRow}>
            <Text style={styles.defaultValueLabel}>Maximum Slots</Text>
            <Text style={styles.defaultValueText}>{maxSlotsInput}</Text>
          </View>

          {showUpdateDefaults ? (
            <>
              <Text style={styles.fieldLabel}>Slot Duration (minutes)</Text>
              <TextInput
                style={styles.maxSlotsInput}
                value={slotDurationMinutesInput}
                onChangeText={setSlotDurationMinutesInput}
                keyboardType="number-pad"
                placeholder="e.g. 45"
              />

              <Text style={styles.fieldLabel}>Maximum Slots</Text>
              <TextInput
                style={styles.maxSlotsInput}
                value={maxSlotsInput}
                onChangeText={setMaxSlotsInput}
                keyboardType="number-pad"
                placeholder="e.g. 3"
              />

              <View style={styles.formActions}>
                <PrimaryWideButton
                  text="SAVE DEFAULT VALUES"
                  onPress={handleUpdateDefaultValues}
                  color={AppColors.primary}
                />
                <PrimaryWideButton
                  text="CANCEL"
                  onPress={() => setShowUpdateDefaults(false)}
                  color="#e9ecef"
                  textColor="#666"
                />
              </View>
            </>
          ) : (
            <PrimaryWideButton
              text="UPDATE DEFAULT VALUES"
              onPress={() => setShowUpdateDefaults(true)}
              color={AppColors.primaryLight}
              textColor={AppColors.primaryDark}
            />
          )}
        </SurfaceCard>

        <SectionHeader title="Create Slot Manually" />
        <SurfaceCard>
          <Text style={styles.formHint}>Create a single slot by selecting start and end time.</Text>
          <View style={styles.rowInputs}>
            <TextInput
              style={styles.timeInput}
              value={manualStartTime}
              onChangeText={setManualStartTime}
              placeholder="HH:mm"
              autoCapitalize="none"
              maxLength={5}
            />
            <Text style={styles.timeSeparator}>to</Text>
            <TextInput
              style={styles.timeInput}
              value={manualEndTime}
              onChangeText={setManualEndTime}
              placeholder="HH:mm"
              autoCapitalize="none"
              maxLength={5}
            />
          </View>
          <PrimaryWideButton
            text={creatingManual ? 'CREATING...' : 'CREATE SLOT'}
            onPress={handleCreateManualSlot}
            color={AppColors.primary}
          />
        </SurfaceCard>

        <SectionHeader title="Auto Generate Slots" />
        <SurfaceCard>
          <Text style={styles.formHint}>Optional range: set start/end and generate slots in that window only.</Text>
          <View style={styles.rowInputs}>
            <TextInput
              style={styles.timeInput}
              value={autoStartTime}
              onChangeText={setAutoStartTime}
              placeholder="Start HH:mm"
              autoCapitalize="none"
              maxLength={5}
            />
            <Text style={styles.timeSeparator}>to</Text>
            <TextInput
              style={styles.timeInput}
              value={autoEndTime}
              onChangeText={setAutoEndTime}
              placeholder="End HH:mm"
              autoCapitalize="none"
              maxLength={5}
            />
          </View>

          <PrimaryWideButton
            text={generating ? 'GENERATING...' : 'GENERATE SLOTS FOR SELECTED DATE'}
            onPress={handleGenerateSlots}
            color={AppColors.primary}
          />
        </SurfaceCard>

        {/* Slots Summary */}
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryIcon}>📊</Text>
            <Text style={styles.summaryValue}>{summary.total}</Text>
            <Text style={styles.summaryLabel}>Total</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryIcon}>✓</Text>
            <Text style={styles.summaryValue}>{summary.available}</Text>
            <Text style={styles.summaryLabel}>Available</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryIcon}>📍</Text>
            <Text style={styles.summaryValue}>{summary.occupied}</Text>
            <Text style={styles.summaryLabel}>Booked</Text>
          </View>
        </View>

        {/* Slots List */}
        <SectionHeader title={`Slots on ${formatDate(date)}`} />
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={AppColors.primary} />
          </View>
        ) : slots.length > 0 ? (
          <FlatList
            scrollEnabled={false}
            data={slots}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => (
              <SurfaceCard>
                <View style={styles.slotRow}>
                  <View style={styles.slotLeft}>
                    <View style={styles.slotStatus}>
                      <MaterialCommunityIcons
                        name={item.availabilityStatus === 'occupied' ? 'check-circle' : 'clock-outline'}
                        size={18}
                        color={item.availabilityStatus === 'occupied' ? AppColors.primary : '#999'}
                      />
                    </View>
                    <View style={styles.slotInfo}>
                      <Text style={styles.slotTime}>
                        {item.startTime} — {item.endTime}
                      </Text>
                      <Text style={styles.slotDuration}>{item.slotDurationMinutes} mins</Text>
                      <Text style={[styles.slotStatusText, { color: getOccupiedState(item) ? '#b45309' : '#15803d' }]}>
                        {getOccupiedState(item)
                          ? item.blockedBy === 'session'
                            ? 'Blocked by session'
                            : item.blockedBy === 'booking'
                              ? 'Booked by member'
                              : 'Booked'
                          : 'Available'}
                      </Text>
                    </View>
                  </View>

                  {!getOccupiedState(item) ? (
                    <View style={styles.actionColumn}>
                      <TouchableOpacity style={styles.iconButton} onPress={() => startEditSlot(item)}>
                        <MaterialCommunityIcons name="pencil-outline" size={18} color={AppColors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.iconButton} onPress={() => handleDeleteSlot(item._id)}>
                        <MaterialCommunityIcons name="delete-outline" size={18} color="#e74c3c" />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                {editingSlotId === item._id ? (
                  <View style={styles.editBox}>
                    <Text style={styles.fieldLabel}>Edit Slot Time</Text>
                    <View style={styles.rowInputs}>
                      <TextInput
                        style={styles.timeInput}
                        value={editStartTime}
                        onChangeText={setEditStartTime}
                        placeholder="HH:mm"
                        autoCapitalize="none"
                        maxLength={5}
                      />
                      <Text style={styles.timeSeparator}>to</Text>
                      <TextInput
                        style={styles.timeInput}
                        value={editEndTime}
                        onChangeText={setEditEndTime}
                        placeholder="HH:mm"
                        autoCapitalize="none"
                        maxLength={5}
                      />
                    </View>
                    <TextInput
                      style={styles.maxSlotsInput}
                      value={editDuration}
                      onChangeText={setEditDuration}
                      keyboardType="number-pad"
                      placeholder="Duration in minutes"
                    />
                    <View style={styles.editActions}>
                      <PrimaryWideButton
                        text={savingSlotId === item._id ? 'SAVING...' : 'SAVE'}
                        onPress={() => handleUpdateSlot(item._id)}
                        color={AppColors.primary}
                      />
                      <PrimaryWideButton
                        text="CANCEL"
                        onPress={cancelEditSlot}
                        color="#e9ecef"
                        textColor="#555"
                      />
                    </View>
                  </View>
                ) : null}
              </SurfaceCard>
            )}
          />
        ) : (
          <SurfaceCard>
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="calendar-blank" size={48} color="#ddd" />
              <Text style={styles.emptyStateText}>No slots for this date</Text>
            </View>
          </SurfaceCard>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: '#ffffff',
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1f2b33',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#999999',
    fontWeight: '500',
  },
  headerIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: AppColors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentWrap: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  datePicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.primary,
  },
  datePickerText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2b33',
  },
  placeholderText: {
    fontSize: 13,
    color: '#6b7280',
  },
  unavailableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  unavailableIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableTime: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  unavailableReason: {
    fontSize: 12,
    color: '#64748b',
  },
  rowInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: AppColors.primaryLight,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  summaryIcon: {
    fontSize: 24,
    marginBottom: 6,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '900',
    color: AppColors.primaryDark,
  },
  summaryLabel: {
    fontSize: 11,
    color: AppColors.primaryDark,
    fontWeight: '600',
  },
  formTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1f2b33',
    marginBottom: 12,
  },
  formHint: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  maxSlotsInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#ffffff',
    marginBottom: 8,
  },
  timeInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#dfe3e7',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: '#1f2b33',
  },
  timeSeparator: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94a3b8',
  },
  formActions: {
    gap: 10,
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  slotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotLeft: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  slotStatus: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AppColors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  slotInfo: {
    flex: 1,
  },
  slotTime: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1f2b33',
    marginBottom: 4,
  },
  slotDuration: {
    fontSize: 12,
    color: '#999999',
    fontWeight: '500',
    marginBottom: 4,
  },
  slotStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  editBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  editActions: {
    gap: 8,
  },
  emptyState: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    marginTop: 12,
    fontSize: 13,
    color: '#999999',
    fontWeight: '500',
  },
});
