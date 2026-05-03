import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, Platform } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getAuthState } from '@/lib/auth-state';
import { LeaveRequestItem, trainerApi } from '@/lib/trainer-api';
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

const LEAVE_TYPES = ['Personal', 'Medical', 'Vacation', 'Other'];

export default function RequestLeavePage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [startDate, setStartDate] = useState(() => new Date());
  const [endDate, setEndDate] = useState(() => new Date());
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [leaveType, setLeaveType] = useState('Personal');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([]);
  const [leaveBalance, setLeaveBalance] = useState({ totalLeaveBalance: 0, usedLeaveBalance: 0, availableBalance: 0 });

  const pad = (value: number) => String(value).padStart(2, '0');
  const toApiDate = (dateValue: Date) =>
    `${dateValue.getFullYear()}-${pad(dateValue.getMonth() + 1)}-${pad(dateValue.getDate())}`;
  const toUiDate = (dateValue: Date) => dateValue.toLocaleDateString();

  React.useEffect(() => {
    loadLeaveRequests();
    loadLeaveBalance();
  }, []);

  // Reload balance when screen comes into focus (after admin approval, etc)
  useFocusEffect(
    React.useCallback(() => {
      loadLeaveBalance();
      loadLeaveRequests();
    }, [])
  );

  const loadLeaveBalance = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;
      const data = await trainerApi.getLeaveBalance(authState.token);
      setLeaveBalance(data);
    } catch (error) {
      console.error('Error loading leave balance:', error);
    }
  };

  const loadLeaveRequests = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;
      const data = await trainerApi.listLeaveRequests(authState.token);
      setLeaveRequests(data || []);
    } catch (error) {
      console.error('Error loading leave requests:', error);
    }
  };

  const calculateDays = () => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays;
  };

  const handleRequestLeave = async () => {
    if (!startDate || !endDate) {
      Alert.alert('Error', 'Please select start and end dates');
      return;
    }

    const requestedDays = calculateDays();
    if (requestedDays > leaveBalance.availableBalance) {
      Alert.alert('Error', `You only have ${leaveBalance.availableBalance} days available. You requested ${requestedDays} days.`);
      return;
    }

    setLoading(true);
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      await trainerApi.requestLeave(
        {
          startDate: toApiDate(startDate),
          endDate: toApiDate(endDate),
          type: leaveType,
          reason: reason || `${leaveType} leave request`,
        },
        authState.token
      );

      Alert.alert('Success', 'Leave request submitted successfully!');
      await loadLeaveRequests();
      setReason('');
    } catch (error) {
      Alert.alert('Error', 'Failed to submit leave request');
    } finally {
      setLoading(false);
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
        <Text style={{ fontSize: 28, fontWeight: 'bold', color: COLORS.onSurface }}>Request Leave</Text>
        <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, marginTop: 4 }}>Take time off work</Text>
      </View>

      <View style={{ padding: 16 }}>
        {/* Available Balance Card */}
        <View style={{
          backgroundColor: COLORS.primaryContainer,
          borderRadius: 12,
          paddingHorizontal: 16,
          paddingVertical: 20,
          marginBottom: 24,
        }}>
          <Text style={{ fontSize: 11, color: COLORS.onPrimaryContainer, fontWeight: '700', marginBottom: 8 }}>
            AVAILABLE BALANCE
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <Text style={{
              fontSize: 40,
              fontWeight: 'bold',
              color: COLORS.onPrimaryContainer,
            }}>
              {leaveBalance.availableBalance}
            </Text>
            <Text style={{
              fontSize: 16,
              color: COLORS.onPrimaryContainer,
              marginLeft: 8,
              fontWeight: '600',
            }}>
              Days
            </Text>
          </View>
          <Text style={{
            fontSize: 12,
            color: COLORS.onPrimaryContainer,
            opacity: 0.8,
            marginTop: 12,
            lineHeight: 18,
          }}>
            Used {leaveBalance.usedLeaveBalance} of {leaveBalance.totalLeaveBalance} days allocated
          </Text>
        </View>

        {/* Date Range */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Leave Duration
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600', marginBottom: 6 }}>
                Start Date
              </Text>
              <TouchableOpacity
                onPress={() => setShowStartDatePicker(true)}
                style={{
                  backgroundColor: 'white',
                  borderRadius: 12,
                  paddingHorizontal: 12,
                  paddingVertical: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 16, marginRight: 8 }}>📅</Text>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: COLORS.onSurface }}>
                  {toUiDate(startDate)}
                </Text>
              </TouchableOpacity>

              {showStartDatePicker ? (
                <DateTimePicker
                  value={startDate}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'inline' : 'default'}
                  onChange={(_, pickedDate) => {
                    if (Platform.OS !== 'ios') {
                      setShowStartDatePicker(false);
                    }
                    if (pickedDate) {
                      setStartDate(pickedDate);
                    }
                  }}
                />
              ) : null}
            </View>

            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '600', marginBottom: 6 }}>
                End Date
              </Text>
              <TouchableOpacity
                onPress={() => setShowEndDatePicker(true)}
                style={{
                  backgroundColor: 'white',
                  borderRadius: 12,
                  paddingHorizontal: 12,
                  paddingVertical: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 16, marginRight: 8 }}>📅</Text>
                <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: COLORS.onSurface }}>
                  {toUiDate(endDate)}
                </Text>
              </TouchableOpacity>

              {showEndDatePicker ? (
                <DateTimePicker
                  value={endDate}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'inline' : 'default'}
                  onChange={(_, pickedDate) => {
                    if (Platform.OS !== 'ios') {
                      setShowEndDatePicker(false);
                    }
                    if (pickedDate) {
                      setEndDate(pickedDate);
                    }
                  }}
                />
              ) : null}
            </View>
          </View>
          <View style={{ marginTop: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: COLORS.primaryContainer, borderRadius: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.onPrimaryContainer }}>
              Total: {calculateDays()} days
            </Text>
          </View>
        </View>

        {/* Leave Type */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Leave Type
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {LEAVE_TYPES.map((type) => (
              <TouchableOpacity
                key={type}
                onPress={() => setLeaveType(type)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor: leaveType === type ? COLORS.primary : 'white',
                  borderWidth: 1,
                  borderColor: leaveType === type ? COLORS.primary : COLORS.surfaceContainer,
                }}
              >
                <Text style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: leaveType === type ? COLORS.onPrimaryContainer : COLORS.onSurfaceVariant,
                }}>
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Reason */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' }}>
            Reason (Optional)
          </Text>
          <TextInput
            style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 12,
              fontSize: 14,
              color: COLORS.onSurface,
              minHeight: 100,
              textAlignVertical: 'top',
            }}
            placeholder="Tell us why you need this leave..."
            multiline
            value={reason}
            onChangeText={setReason}
          />
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          onPress={handleRequestLeave}
          disabled={loading}
          style={{
            backgroundColor: COLORS.primary,
            borderRadius: 12,
            paddingVertical: 16,
            alignItems: 'center',
            opacity: loading ? 0.6 : 1,
          }}
        >
          <Text style={{
            color: COLORS.onPrimaryContainer,
            fontWeight: '700',
            fontSize: 16,
          }}>
            {loading ? 'SUBMITTING...' : 'SUBMIT REQUEST'} ✈️
          </Text>
        </TouchableOpacity>

        <View style={{ marginTop: 28 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Your Submitted Requests
          </Text>

          {leaveRequests.length === 0 ? (
            <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 14 }}>
              <Text style={{ color: COLORS.onSurfaceVariant, fontSize: 13 }}>No leave requests submitted yet.</Text>
            </View>
          ) : (
            leaveRequests.slice(0, 8).map((item) => {
              const statusColor =
                item.status === 'approved' ? '#1f8b2c' : item.status === 'rejected' ? '#c62828' : '#9c6b00';
              const statusBg =
                item.status === 'approved' ? '#e8f7ec' : item.status === 'rejected' ? '#fdeaea' : '#fff8d9';

              return (
                <View
                  key={item._id}
                  style={{
                    backgroundColor: 'white',
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 10,
                    borderWidth: 1,
                    borderColor: COLORS.surfaceContainer,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.onSurface }}>{item.type}</Text>
                    <View
                      style={{
                        backgroundColor: statusBg,
                        borderRadius: 10,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '700', color: statusColor }}>
                        {item.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant }}>
                    {new Date(item.startDate).toLocaleDateString()} - {new Date(item.endDate).toLocaleDateString()}
                  </Text>
                  {item.reason ? (
                    <Text style={{ marginTop: 6, fontSize: 12, color: COLORS.onSurfaceVariant }} numberOfLines={2}>
                      {item.reason}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </View>
    </ScrollView>
  );
}
