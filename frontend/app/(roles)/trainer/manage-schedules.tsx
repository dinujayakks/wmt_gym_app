import React, { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi, TrainerDaySchedule } from '@/lib/trainer-api';
import {
  ChoiceChip,
  PageHeader,
  PrimaryWideButton,
  SectionHeader,
  SurfaceCard,
} from '@/components/ui/trainer-dashboard';

const DAYS: TrainerDaySchedule['day'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function toTimeDate(timeValue: string) {
  const [h, m] = String(timeValue || '06:00').split(':').map(Number);
  const d = new Date();
  d.setHours(Number.isInteger(h) ? h : 6, Number.isInteger(m) ? m : 0, 0, 0);
  return d;
}

function toTimeString(date: Date) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function toUiTime(timeValue: string) {
  return toTimeDate(timeValue).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ManageSchedulesPage() {
  const router = useRouter();
  const [sameTimeAllDays, setSameTimeAllDays] = useState(true);
  const [days, setDays] = useState<TrainerDaySchedule[]>(
    DAYS.map((day) => ({ day, isAvailable: day !== 'Sunday', startTime: '06:00', endTime: '20:00' }))
  );
  const [loading, setLoading] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{ day: TrainerDaySchedule['day']; field: 'startTime' | 'endTime' } | null>(null);

  useEffect(() => {
    loadSchedules();
  }, []);

  const loadSchedules = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      const data = await trainerApi.getSchedules(authState.token);
      if (data?.days?.length) {
        setSameTimeAllDays(Boolean(data.sameTimeAllDays));
        setDays(data.days);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load schedule';
      Alert.alert('Error', message);
    }
  };

  const updateDay = (dayName: TrainerDaySchedule['day'], patch: Partial<TrainerDaySchedule>) => {
    setDays((prev) => prev.map((day) => (day.day === dayName ? { ...day, ...patch } : day)));
  };

  const handleSameTimeToggle = (sameForAll: boolean) => {
    setSameTimeAllDays(sameForAll);
    if (sameForAll) {
      const source = days.find((d) => d.isAvailable) || days[0];
      setDays((prev) =>
        prev.map((d) => ({
          ...d,
          startTime: source.startTime,
          endTime: source.endTime,
        }))
      );
    }
  };

  const handleTimePicked = (pickedDate?: Date) => {
    if (!pickerTarget || !pickedDate) return;

    const timeValue = toTimeString(pickedDate);
    const selectedDay = days.find((d) => d.day === pickerTarget.day);
    if (!selectedDay) return;

    if (pickerTarget.field === 'startTime') {
      if (toTimeDate(timeValue) >= toTimeDate(selectedDay.endTime)) {
        Alert.alert('Invalid time', 'Start time must be before end time.');
        return;
      }
    }

    if (pickerTarget.field === 'endTime') {
      if (toTimeDate(timeValue) <= toTimeDate(selectedDay.startTime)) {
        Alert.alert('Invalid time', 'End time must be after start time.');
        return;
      }
    }

    if (sameTimeAllDays) {
      setDays((prev) => prev.map((d) => ({ ...d, [pickerTarget.field]: timeValue })));
    } else {
      updateDay(pickerTarget.day, { [pickerTarget.field]: timeValue });
    }
  };

  const handleSaveSchedules = async () => {
    if (!days.some((d) => d.isAvailable)) {
      Alert.alert('Error', 'Please enable at least one available day.');
      return;
    }

    setLoading(true);
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      await trainerApi.updateSchedules(
        {
          sameTimeAllDays,
          days,
        },
        authState.token
      );

      Alert.alert('Success', 'Availability updated successfully.');
      router.back();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update schedule';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  const sourceDay = days.find((d) => d.isAvailable) || days[0];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
      <PageHeader
        title="Manage Schedules"
        subtitle="Set same timing for all days or customize each day"
        onBack={() => router.back()}
      />

      <View style={styles.contentWrap}>
        <SectionHeader title="Availability Mode" />
        <View style={styles.modeRow}>
          <View style={{ flex: 1 }}>
            <ChoiceChip label="Same For All Days" selected={sameTimeAllDays} onPress={() => handleSameTimeToggle(true)} />
          </View>
          <View style={{ flex: 1 }}>
            <ChoiceChip label="Different Per Day" selected={!sameTimeAllDays} onPress={() => handleSameTimeToggle(false)} />
          </View>
        </View>

        {sameTimeAllDays ? (
          <SurfaceCard>
            <Text style={styles.cardTitle}>Common Time For All Available Days</Text>
            <View style={styles.commonTimeRow}>
              <TouchableOpacity
                onPress={() => setPickerTarget({ day: sourceDay.day, field: 'startTime' })}
                style={styles.timeBox}
              >
                <Text style={styles.timeLabel}>START</Text>
                <Text style={styles.timeValue}>{toUiTime(sourceDay.startTime)}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setPickerTarget({ day: sourceDay.day, field: 'endTime' })}
                style={styles.timeBox}
              >
                <Text style={styles.timeLabel}>END</Text>
                <Text style={styles.timeValue}>{toUiTime(sourceDay.endTime)}</Text>
              </TouchableOpacity>
            </View>
          </SurfaceCard>
        ) : null}

        <SectionHeader title="Weekly Availability" />
        <View style={{ gap: 10, marginBottom: 16 }}>
          {days.map((day) => (
            <SurfaceCard key={day.day}>
              <View style={styles.dayTopRow}>
                <Text style={styles.dayName}>{day.day}</Text>
                <ChoiceChip
                  label={day.isAvailable ? 'AVAILABLE' : 'OFF'}
                  selected={day.isAvailable}
                  onPress={() => updateDay(day.day, { isAvailable: !day.isAvailable })}
                />
              </View>

              {day.isAvailable ? (
                <View style={[styles.commonTimeRow, { opacity: sameTimeAllDays ? 0.55 : 1 }]}>
                  <TouchableOpacity
                    disabled={sameTimeAllDays}
                    onPress={() => setPickerTarget({ day: day.day, field: 'startTime' })}
                    style={styles.timeBox}
                  >
                    <Text style={styles.timeLabel}>START</Text>
                    <Text style={styles.timeValue}>{toUiTime(day.startTime)}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={sameTimeAllDays}
                    onPress={() => setPickerTarget({ day: day.day, field: 'endTime' })}
                    style={styles.timeBox}
                  >
                    <Text style={styles.timeLabel}>END</Text>
                    <Text style={styles.timeValue}>{toUiTime(day.endTime)}</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </SurfaceCard>
          ))}
        </View>

        <PrimaryWideButton text={loading ? 'SAVING...' : 'SAVE AVAILABILITY'} onPress={handleSaveSchedules} />
      </View>

      {pickerTarget ? (
        <DateTimePicker
          value={toTimeDate(days.find((d) => d.day === pickerTarget.day)?.[pickerTarget.field] || '06:00')}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, pickedDate) => {
            if (Platform.OS !== 'ios') {
              setPickerTarget(null);
            }
            if (pickedDate) {
              handleTimePicked(pickedDate);
            }
          }}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f3f5',
  },
  contentWrap: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#27343d',
    marginBottom: 8,
  },
  commonTimeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  timeBox: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#f5f7f9',
    borderWidth: 1,
    borderColor: '#e0e5e9',
    paddingVertical: 10,
    alignItems: 'center',
  },
  timeLabel: {
    fontSize: 11,
    color: '#6e7a84',
    fontWeight: '700',
  },
  timeValue: {
    marginTop: 2,
    fontSize: 14,
    color: '#1e2a33',
    fontWeight: '800',
  },
  dayTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dayName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1f2b33',
  },
});
