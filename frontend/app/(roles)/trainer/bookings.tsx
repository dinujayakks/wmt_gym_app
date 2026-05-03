import React, { useCallback, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  FlatList,
  Modal,
  TextInput,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { getAuthState } from '@/lib/auth-state';
import { bookingApi } from '@/lib/booking-api';
import { AppColors } from '@/constants/theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SectionHeader, SurfaceCard, PrimaryWideButton, PageHeader } from '@/components/ui/trainer-dashboard';
import { LinearGradient } from 'expo-linear-gradient';

interface BookingRecord {
  _id: string;
  trainerId: string;
  memberId: {
    _id: string;
    name: string;
    email?: string;
  };
  date: string;
  startTime: string;
  endTime: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  sessionName: string;
  cancellationReason?: string;
  cancelledBy?: 'trainer' | 'member' | 'admin';
  bookedAt: string;
  ptHoursAllocated?: number;
  type?: string;
}

export default function TrainerBookingsPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string }>();
  const token = getAuthState().token;
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled'>(
    params.status === 'pending' || params.status === 'confirmed' || params.status === 'completed' || params.status === 'cancelled'
      ? params.status
      : 'all'
  );
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleStartTime, setRescheduleStartTime] = useState('');
  const [rescheduleEndTime, setRescheduleEndTime] = useState('');

  const loadBookings = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const filters = statusFilter === 'all' ? {} : { status: statusFilter };
      const response = await bookingApi.getTrainerBookings(token, filters);
      setBookings(response.bookings || []);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load bookings';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, token]);

  useFocusEffect(
    useCallback(() => {
      if (params.status === 'pending' || params.status === 'confirmed' || params.status === 'completed' || params.status === 'cancelled') {
        setStatusFilter(params.status);
      }
      loadBookings();
    }, [loadBookings, params.status])
  );

  const handleCancelBooking = async () => {
    if (!selectedBooking || !token) return;

    try {
      setLoading(true);
      await bookingApi.updateTrainerBooking(
        selectedBooking._id,
        {
          status: 'cancelled',
          cancellationReason: cancellationReason || 'Cancelled by trainer',
        },
        token
      );
      Alert.alert('Success', 'Booking cancelled');
      setShowCancelModal(false);
      setCancellationReason('');
      setSelectedBooking(null);
      loadBookings();
    } catch (error) {
      Alert.alert('Error', 'Failed to cancel booking');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteBooking = async (booking: BookingRecord) => {
    if (!token) return;

    Alert.alert('Complete Booking', 'Mark this session as completed?', [
      { text: 'Cancel' },
      {
        text: 'Mark Complete',
        onPress: async () => {
          try {
            await bookingApi.updateTrainerBooking(
              booking._id,
              {
                status: 'completed',
                cancellationReason: 'Session completed',
              },
              token
            );
            loadBookings();
          } catch (error) {
            Alert.alert('Error', 'Failed to update booking');
          }
        },
      },
    ]);
  };

  const handleApproveBooking = async (booking: BookingRecord) => {
    if (!token) return;

    try {
      setLoading(true);
      await bookingApi.approveTrainerBooking(booking._id, token);
      Alert.alert('Success', 'Booking approved!');
      loadBookings();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to approve booking';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  const handleRescheduleBooking = async () => {
    if (!selectedBooking || !token || !rescheduleDate || !rescheduleStartTime || !rescheduleEndTime) return;

    try {
      setLoading(true);
      await bookingApi.rescheduleTrainerBooking(
        selectedBooking._id,
        rescheduleDate,
        rescheduleStartTime,
        rescheduleEndTime,
        undefined,
        token
      );
      Alert.alert('Success', 'Booking rescheduled!');
      setShowRescheduleModal(false);
      setRescheduleDate('');
      setRescheduleStartTime('');
      setRescheduleEndTime('');
      setSelectedBooking(null);
      loadBookings();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to reschedule booking';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  const filteredBookings = bookings.filter(
    (b) => statusFilter === 'all' || b.status === statusFilter
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return '#f39c12';
      case 'confirmed':
        return '#3498db';
      case 'completed':
        return '#27ae60';
      case 'cancelled':
        return '#e74c3c';
      default:
        return '#999';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return 'clock-outline';
      case 'confirmed':
        return 'clock-check';
      case 'completed':
        return 'check-circle';
      case 'cancelled':
        return 'cancel';
      default:
        return 'circle';
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 100 }}
    >
      <PageHeader
        title="Bookings"
        subtitle="Manage your session bookings"
        onBack={() => router.back()}
      />

      {/* Filters */}
      <View style={styles.contentWrap}>
        <SectionHeader title="Filter by Status" />
        <View style={styles.filterRow}>
          {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map((status) => (
            <TouchableOpacity
              key={status}
              style={[
                styles.filterButton,
                statusFilter === status && styles.filterButtonActive,
              ]}
              onPress={() => setStatusFilter(status)}
            >
              <LinearGradient
                colors={statusFilter === status ? ['#1d6f4f', '#35c36b'] : ['#ffffff', '#f4f7fb']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.filterButtonFill}
              >
                <Text
                  style={[
                    styles.filterButtonText,
                    statusFilter === status && styles.filterButtonTextActive,
                  ]}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>

        {/* Summary Stats */}
        <View style={styles.statsGrid}>
          <LinearGradient colors={['#fff8df', '#ffe8b3']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.statCard}>
            <Text style={styles.statIcon}>⏳</Text>
            <Text style={styles.statValue}>{bookings.filter(b => b.status === 'pending').length}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </LinearGradient>
          <LinearGradient colors={['#e9f5ff', '#cfe9ff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.statCard}>
            <Text style={styles.statIcon}>📅</Text>
            <Text style={styles.statValue}>{bookings.filter(b => b.status === 'confirmed').length}</Text>
            <Text style={styles.statLabel}>Confirmed</Text>
          </LinearGradient>
          <LinearGradient colors={['#e8f9ed', '#c4efcf']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.statCard}>
            <Text style={styles.statIcon}>✓</Text>
            <Text style={styles.statValue}>{bookings.filter(b => b.status === 'completed').length}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </LinearGradient>
        </View>

        {/* Bookings List */}
        <SectionHeader title={`${filteredBookings.length} ${statusFilter === 'all' ? 'Total' : statusFilter} Booking${filteredBookings.length !== 1 ? 's' : ''}`} />

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={AppColors.primary} />
          </View>
        ) : filteredBookings.length > 0 ? (
          <FlatList
            scrollEnabled={false}
            data={filteredBookings}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => (
              <SurfaceCard>
                <View style={styles.bookingRow}>
                  <View style={styles.bookingLeft}>
                    <View style={styles.mobileAvatar}>
                      <Text style={styles.mobileInitial}>
                        {item.memberId.name.split(' ').map((n: string) => n[0]).join('')}
                      </Text>
                    </View>
                    <View style={styles.bookingInfo}>
                      <Text style={styles.memberName}>
                        {item.memberId.name}
                      </Text>
                      <Text style={styles.sessionName}>{item.sessionName}</Text>
                      <Text style={styles.dateTime}>
                        {item.date} • {item.startTime}-{item.endTime}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bookingRight}>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: getStatusColor(item.status) + '20' },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={getStatusIcon(item.status)}
                        size={14}
                        color={getStatusColor(item.status)}
                      />
                      <Text
                        style={[
                          styles.statusText,
                          { color: getStatusColor(item.status) },
                        ]}
                      >
                        {item.status}
                      </Text>
                    </View>

                    {item.status === 'pending' && (
                      <View style={styles.actionButtons}>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => handleApproveBooking(item)}
                        >
                          <MaterialCommunityIcons
                            name="check-circle-outline"
                            size={16}
                            color="#27ae60"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => {
                            setSelectedBooking(item);
                            setShowRescheduleModal(true);
                          }}
                        >
                          <MaterialCommunityIcons
                            name="calendar-edit"
                            size={16}
                            color="#3498db"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => {
                            setSelectedBooking(item);
                            setShowCancelModal(true);
                          }}
                        >
                          <MaterialCommunityIcons
                            name="delete-outline"
                            size={16}
                            color="#e74c3c"
                          />
                        </TouchableOpacity>
                      </View>
                    )}
                    {item.status === 'confirmed' && (
                      <View style={styles.actionButtons}>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => handleCompleteBooking(item)}
                        >
                          <MaterialCommunityIcons
                            name="check-circle-outline"
                            size={16}
                            color="#27ae60"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => {
                            setSelectedBooking(item);
                            setShowRescheduleModal(true);
                          }}
                        >
                          <MaterialCommunityIcons
                            name="calendar-edit"
                            size={16}
                            color="#3498db"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => {
                            setSelectedBooking(item);
                            setShowCancelModal(true);
                          }}
                        >
                          <MaterialCommunityIcons
                            name="delete-outline"
                            size={16}
                            color="#e74c3c"
                          />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>

                {item.cancellationReason && (
                  <View style={styles.cancellationNote}>
                    <Text style={styles.cancellationLabel}>Cancellation Reason:</Text>
                    <Text style={styles.cancellationText}>{item.cancellationReason}</Text>
                  </View>
                )}
              </SurfaceCard>
            )}
          />
        ) : (
          <SurfaceCard>
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="calendar-blank" size={48} color="#ddd" />
              <Text style={styles.emptyStateText}>
                No {statusFilter === 'all' ? '' : statusFilter} bookings
              </Text>
            </View>
          </SurfaceCard>
        )}
      </View>

      {/* Cancel Modal */}
      <Modal
        visible={showCancelModal}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Cancel Booking</Text>
            <Text style={styles.modalSubtitle}>
              {selectedBooking?.memberId.name}
              {'\n'}
              {selectedBooking?.date} • {selectedBooking?.startTime}-{selectedBooking?.endTime}
            </Text>

            <Text style={styles.reasonLabel}>Reason (Optional)</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="Why are you cancelling this session?"
              value={cancellationReason}
              onChangeText={setCancellationReason}
              multiline
              numberOfLines={3}
              placeholderTextColor="#ccc"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: '#e9ecef' }]}
                onPress={() => {
                  setShowCancelModal(false);
                  setCancellationReason('');
                  setSelectedBooking(null);
                }}
              >
                <Text style={[styles.modalButtonText, { color: '#666' }]}>DISMISS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: '#e74c3c' }]}
                onPress={handleCancelBooking}
                disabled={loading}
              >
                <Text style={[styles.modalButtonText, { color: '#fff' }]}>
                  {loading ? '...' : 'CANCEL BOOKING'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        visible={showRescheduleModal}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Reschedule Booking</Text>
            <Text style={styles.modalSubtitle}>
              {selectedBooking?.memberId.name}
            </Text>

            <Text style={styles.reasonLabel}>New Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="2025-04-15"
              value={rescheduleDate}
              onChangeText={setRescheduleDate}
              placeholderTextColor="#ccc"
            />

            <Text style={styles.reasonLabel}>Start Time (HH:MM)</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="10:00"
              value={rescheduleStartTime}
              onChangeText={setRescheduleStartTime}
              placeholderTextColor="#ccc"
            />

            <Text style={styles.reasonLabel}>End Time (HH:MM)</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="11:00"
              value={rescheduleEndTime}
              onChangeText={setRescheduleEndTime}
              placeholderTextColor="#ccc"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: '#e9ecef' }]}
                onPress={() => {
                  setShowRescheduleModal(false);
                  setRescheduleDate('');
                  setRescheduleStartTime('');
                  setRescheduleEndTime('');
                  setSelectedBooking(null);
                }}
              >
                <Text style={[styles.modalButtonText, { color: '#666' }]}>DISMISS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: '#3498db' }]}
                onPress={handleRescheduleBooking}
                disabled={loading || !rescheduleDate || !rescheduleStartTime || !rescheduleEndTime}
              >
                <Text style={[styles.modalButtonText, { color: '#fff' }]}>
                  {loading ? '...' : 'RESCHEDULE'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  filterButtonFill: {
    flex: 1,
    width: '100%',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  filterButtonActive: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  filterButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#666',
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  statIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1f2b33',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    color: '#666',
    fontWeight: '600',
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  bookingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  bookingLeft: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  mobileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AppColors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  mobileInitial: {
    fontSize: 12,
    fontWeight: '800',
    color: AppColors.primary,
  },
  bookingInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1f2b33',
    marginBottom: 2,
  },
  sessionName: {
    fontSize: 12,
    color: AppColors.primary,
    fontWeight: '600',
    marginBottom: 4,
  },
  dateTime: {
    fontSize: 11,
    color: '#999',
  },
  bookingRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 4,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancellationNote: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  cancellationLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#999',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  cancellationText: {
    fontSize: 12,
    color: '#e74c3c',
    fontWeight: '500',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1f2b33',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
    marginBottom: 20,
  },
  reasonLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
    marginBottom: 8,
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 10,
    fontSize: 12,
    color: '#1f2b33',
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
