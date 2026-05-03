import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi, TrainerNotification } from '@/lib/trainer-api';

const COLORS = {
  primary: '#4ED800',
  primaryContainer: '#D3E7B0',
  onPrimaryContainer: '#226900',
  surface: '#F5F5F5',
  surfaceContainer: '#E8E8E8',
  onSurface: '#1C1C1C',
  onSurfaceVariant: '#49454E',
};

export default function TrainerNotificationsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<TrainerNotification[]>([]);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const authState = getAuthState();
      if (!authState?.token) return;

      const data = await trainerApi.getNotifications(authState.token);
      setNotifications(data.notifications || []);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load notifications';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAllAsRead = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;
      await trainerApi.markAllNotificationsAsRead(authState.token);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to mark all as read';
      Alert.alert('Error', message);
    }
  };

  const openNotification = async (item: TrainerNotification) => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;

      if (!item.read) {
        await trainerApi.markNotificationAsRead(item.id, authState.token);
        setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
      }

      Alert.alert(
        item.title,
        `${item.message}${item.decisionNote ? `\n\nAdmin note: ${item.decisionNote}` : ''}`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to open notification';
      Alert.alert('Error', message);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.surface }}>
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: 16,
          backgroundColor: 'white',
          borderBottomWidth: 1,
          borderBottomColor: COLORS.surfaceContainer,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={{ fontSize: 20 }}>‹</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: '700', color: COLORS.onSurface }}>Notifications</Text>
          <TouchableOpacity onPress={markAllAsRead}>
            <Text style={{ color: COLORS.primary, fontWeight: '600' }}>Mark all</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={loadNotifications}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => openNotification(item)}
            style={{
              backgroundColor: item.read ? 'white' : '#eff9e3',
              borderRadius: 12,
              padding: 14,
              marginBottom: 10,
              borderWidth: 1,
              borderColor: COLORS.surfaceContainer,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.onSurface }}>{item.title}</Text>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant }}>
                {new Date(item.reviewedAt).toLocaleDateString()}
              </Text>
            </View>
            <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, lineHeight: 18 }}>{item.message}</Text>
            {!item.read ? (
              <Text style={{ marginTop: 8, fontSize: 11, fontWeight: '700', color: COLORS.onPrimaryContainer }}>
                NEW
              </Text>
            ) : null}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <Text style={{ color: COLORS.onSurfaceVariant }}>No notifications yet</Text>
          </View>
        }
      />
    </View>
  );
}
