import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, FlatList, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi, TrainerAvailability, TrainerDaySchedule } from '@/lib/trainer-api';
import DateTimePicker from '@react-native-community/datetimepicker';

const COLORS = {
  primary: '#4ED800',
  primaryContainer: '#D3E7B0',
  onPrimaryContainer: '#226900',
  surface: '#F5F5F5',
  surfaceContainer: '#E8E8E8',
  onSurface: '#1C1C1C',
  onSurfaceVariant: '#49454E',
};

export default function ScheduleSessionPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [sessionType, setSessionType] = useState<'1v1' | 'group'>('group');
  const [name, setName] = useState('');
  const [sessionDate, setSessionDate] = useState(new Date());
  const [startTime, setStartTime] = useState(() => {
    const d = new Date();
    d.setHours(6, 0, 0, 0);
    return d;
  });
  const [endTime, setEndTime] = useState(() => {
    const d = new Date();
    d.setHours(7, 0, 0, 0);
    return d;
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [availability, setAvailability] = useState<TrainerAvailability | null>(null);
  const [loading, setLoading] = useState(false);

  const pad = (value: number) => String(value).padStart(2, '0');
  const toApiDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toApiTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const toUiDate = (d: Date) => d.toLocaleDateString();
  const toUiTime = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  useEffect(() => {
    loadMembers();
    loadAvailability();
  }, []);

  const dayNameByDate = (dateValue: Date): TrainerDaySchedule['day'] => {
    const names: TrainerDaySchedule['day'][] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return names[dateValue.getDay()];
  };

  const toMinutes = (timeValue: string) => {
    const [h, m] = String(timeValue || '').split(':').map(Number);
    if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
    return h * 60 + m;
  };

  const getDayAvailability = (dateValue: Date) => {
    const dayName = dayNameByDate(dateValue);
    return availability?.days?.find((d) => d.day === dayName) || null;
  };

  const loadMembers = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;
      const membersData = await trainerApi.listMembers(authState.token);
      setMembers(membersData || []);
    } catch (error) {
      console.error('Error loading members:', error);
    }
  };

  const loadAvailability = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;
      const data = await trainerApi.getSchedules(authState.token);
      setAvailability(data);
    } catch (error) {
      console.error('Error loading availability:', error);
    }
  };

  const handleCreateSession = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter session name');
      return;
    }

    if (sessionType === '1v1' && selectedMembers.length !== 1) {
      Alert.alert('Error', 'Please select exactly one member for 1v1 sessions');
      return;
    }

    if (sessionType === 'group' && selectedMembers.length === 0) {
      Alert.alert('Error', 'Please select at least one member for group sessions');
      return;
    }

    if (endTime <= startTime) {
      Alert.alert('Error', 'End time must be after start time');
      return;
    }

    const dayAvailability = getDayAvailability(sessionDate);
    if (!dayAvailability || !dayAvailability.isAvailable) {
      const day = dayNameByDate(sessionDate);
      Alert.alert('Unavailable Day', `You are marked unavailable on ${day}. Update Manage Schedules first.`);
      return;
    }

    const selectedStart = Number(startTime.getHours()) * 60 + Number(startTime.getMinutes());
    const selectedEnd = Number(endTime.getHours()) * 60 + Number(endTime.getMinutes());
    const availableStart = toMinutes(dayAvailability.startTime);
    const availableEnd = toMinutes(dayAvailability.endTime);

    if (
      availableStart === null ||
      availableEnd === null ||
      selectedStart < availableStart ||
      selectedEnd > availableEnd
    ) {
      Alert.alert(
        'Outside Availability',
        `This session is outside your ${dayAvailability.day} availability (${dayAvailability.startTime} - ${dayAvailability.endTime}).`
      );
      return;
    }

    setLoading(true);
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      const sessionPayload: any = {
        name,
        date: toApiDate(sessionDate),
        startTime: toApiTime(startTime),
        endTime: toApiTime(endTime),
        sessionType,
      };

      // For 1v1 sessions, use singleMemberId; for group, use memberIds
      if (sessionType === '1v1') {
        sessionPayload.singleMemberId = selectedMembers[0];
      } else {
        sessionPayload.memberIds = selectedMembers;
      }

      await trainerApi.createSession(sessionPayload, authState.token);

      Alert.alert('Success', 'Session scheduled successfully!');
      setName('');
      setSelectedMembers([]);
      setSessionDate(new Date());
      setSessionType('group');
      router.back();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create session';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  const toggleMember = (memberId: string) => {
    if (sessionType === '1v1') {
      // For one-on-one sessions, only allow one member to be selected
      setSelectedMembers((prev) =>
        prev.includes(memberId) ? [] : [memberId]
      );
    } else {
      // For group sessions, allow multiple members
      setSelectedMembers((prev) =>
        prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
      );
    }
  };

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
        <Text style={{ fontSize: 28, fontWeight: 'bold', color: COLORS.onSurface }}>Schedule Session</Text>
        <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, marginTop: 4 }}>Set the pace for your next session</Text>
      </View>

      <View style={{ padding: 16 }}>
        {/* Session Type Selector */}
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' }}>
            Session Type
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity
              onPress={() => {
                setSessionType('1v1');
                setSelectedMembers([]);
              }}
              style={{
                flex: 1,
                backgroundColor: sessionType === '1v1' ? COLORS.primary : 'white',
                borderRadius: 12,
                paddingVertical: 12,
                alignItems: 'center',
                borderWidth: 2,
                borderColor: sessionType === '1v1' ? COLORS.primary : COLORS.surfaceContainer,
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '600',
                  color: sessionType === '1v1' ? 'white' : COLORS.onSurface,
                }}
              >
                1v1 Session
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setSessionType('group');
                setSelectedMembers([]);
              }}
              style={{
                flex: 1,
                backgroundColor: sessionType === 'group' ? COLORS.primary : 'white',
                borderRadius: 12,
                paddingVertical: 12,
                alignItems: 'center',
                borderWidth: 2,
                borderColor: sessionType === 'group' ? COLORS.primary : COLORS.surfaceContainer,
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '600',
                  color: sessionType === 'group' ? 'white' : COLORS.onSurface,
                }}
              >
                Group Session
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Session Name */}
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' }}>
            Session Name
          </Text>
          <TextInput
            style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 12,
              fontSize: 16,
              fontWeight: '500',
              color: COLORS.onSurface,
            }}
            placeholder="e.g., HIIT Session Elite"
            value={name}
            onChangeText={setName}
          />
        </View>

        {/* Date */}
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' }}>
            Launch Date
          </Text>
          <TouchableOpacity
            onPress={() => setShowDatePicker(true)}
            style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: 20, marginRight: 12 }}>📅</Text>
            <Text style={{ flex: 1, fontSize: 16, fontWeight: '500', color: COLORS.onSurface }}>
              {toUiDate(sessionDate)}
            </Text>
          </TouchableOpacity>

          {showDatePicker ? (
            <DateTimePicker
              value={sessionDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={(_, pickedDate) => {
                if (Platform.OS !== 'ios') {
                  setShowDatePicker(false);
                }
                if (pickedDate) {
                  setSessionDate(pickedDate);
                }
              }}
            />
          ) : null}
        </View>

        {/* Time Window */}
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' }}>
            Window
          </Text>
          <View style={{
            backgroundColor: 'white',
            borderRadius: 12,
            flexDirection: 'row',
            overflow: 'hidden',
          }}>
            <TouchableOpacity
              onPress={() => setShowStartTimePicker(true)}
              style={{
                flex: 1,
                paddingHorizontal: 16,
                paddingVertical: 14,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: '500', color: COLORS.onSurface }}>
                {toUiTime(startTime)}
              </Text>
            </TouchableOpacity>
            <View style={{ width: 1, backgroundColor: COLORS.surfaceContainer }} />
            <TouchableOpacity
              onPress={() => setShowEndTimePicker(true)}
              style={{
                flex: 1,
                paddingHorizontal: 16,
                paddingVertical: 14,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: '500', color: COLORS.onSurface }}>
                {toUiTime(endTime)}
              </Text>
            </TouchableOpacity>
          </View>

          {showStartTimePicker ? (
            <DateTimePicker
              value={startTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, pickedDate) => {
                if (Platform.OS !== 'ios') {
                  setShowStartTimePicker(false);
                }
                if (pickedDate) {
                  setStartTime(pickedDate);
                }
              }}
            />
          ) : null}

          {showEndTimePicker ? (
            <DateTimePicker
              value={endTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, pickedDate) => {
                if (Platform.OS !== 'ios') {
                  setShowEndTimePicker(false);
                }
                if (pickedDate) {
                  setEndTime(pickedDate);
                }
              }}
            />
          ) : null}
        </View>

        {/* Availability Info */}
        <View
          style={{
            backgroundColor: COLORS.primaryContainer,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 10,
            marginBottom: 20,
          }}
        >
          {(() => {
            const dayAvailability = getDayAvailability(sessionDate);
            if (!dayAvailability || !dayAvailability.isAvailable) {
              return (
                <Text style={{ color: COLORS.onPrimaryContainer, fontSize: 12, fontWeight: '600' }}>
                  You are unavailable on {dayNameByDate(sessionDate)}. Update this in Manage Schedules.
                </Text>
              );
            }

            return (
              <Text style={{ color: COLORS.onPrimaryContainer, fontSize: 12, fontWeight: '600' }}>
                Available on {dayAvailability.day}: {dayAvailability.startTime} - {dayAvailability.endTime}
              </Text>
            );
          })()}
        </View>

        {/* Members Selection */}
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' }}>
            {sessionType === 'PERSONAL_ONE_ON_ONE' ? 'Selected Member' : 'Target Members'} ({selectedMembers.length})
          </Text>
          <FlatList
            scrollEnabled={false}
            data={members}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => toggleMember(item._id)}
                style={{
                  backgroundColor: selectedMembers.includes(item._id) ? COLORS.primary : 'white',
                  borderRadius: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  marginBottom: 8,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <View style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: selectedMembers.includes(item._id) ? COLORS.onPrimaryContainer : COLORS.surfaceContainer,
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 12,
                  }}>
                    <Text style={{ color: selectedMembers.includes(item._id) ? COLORS.primary : COLORS.onSurfaceVariant }}>
                      {item.name[0]}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{
                      fontSize: 14,
                      fontWeight: '600',
                      color: selectedMembers.includes(item._id) ? COLORS.onPrimaryContainer : COLORS.onSurface,
                    }}>
                      {item.name}
                    </Text>
                    <Text style={{
                      fontSize: 11,
                      color: selectedMembers.includes(item._id) ? COLORS.onPrimaryContainer : COLORS.onSurfaceVariant,
                    }}>
                      {item.email}
                    </Text>
                  </View>
                </View>
                <Text style={{
                  fontSize: 18,
                  color: selectedMembers.includes(item._id) ? COLORS.onPrimaryContainer : COLORS.onSurfaceVariant,
                }}>
                  {selectedMembers.includes(item._id) ? '✓' : '○'}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          onPress={handleCreateSession}
          disabled={loading || !name.trim() || selectedMembers.length === 0}
          style={{
            backgroundColor: name.trim() && selectedMembers.length > 0 ? COLORS.primary : COLORS.primaryContainer,
            borderRadius: 12,
            paddingVertical: 16,
            alignItems: 'center',
            marginTop: 20,
            opacity: loading ? 0.6 : 1,
          }}
        >
          <Text style={{
            color: COLORS.onPrimaryContainer,
            fontWeight: '700',
            fontSize: 16,
          }}>
            {loading ? 'SCHEDULING...' : 'SCHEDULE SESSION'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
