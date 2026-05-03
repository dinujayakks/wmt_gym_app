import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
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
};

export default function SettingsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const authState = getAuthState();
      if (!authState?.token) return;
      const data = await trainerApi.getProfile(authState.token);
      setProfile(data);
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', onPress: () => {} },
      {
        text: 'Logout',
        onPress: () => {
          const authState = getAuthState();
          authState.token = null;
          authState.user = null;
          router.push('/(auth)/login');
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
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
        <Text style={{ fontSize: 28, fontWeight: 'bold', color: COLORS.onSurface }}>Settings</Text>
      </View>

      <View style={{ padding: 16 }}>
        {/* Profile Section */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Profile Information
          </Text>

          <View style={{
            backgroundColor: COLORS.primary,
            borderRadius: 16,
            paddingHorizontal: 16,
            paddingVertical: 20,
            marginBottom: 16,
            flexDirection: 'row',
            alignItems: 'center',
          }}>
            <View style={{
              width: 70,
              height: 70,
              borderRadius: 35,
              backgroundColor: COLORS.onPrimaryContainer,
              justifyContent: 'center',
              alignItems: 'center',
              marginRight: 16,
            }}>
              <Text style={{ fontSize: 32 }}>👤</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{
                fontSize: 18,
                fontWeight: 'bold',
                color: COLORS.onPrimaryContainer,
                marginBottom: 4,
              }}>
                {profile?.name || 'Trainer'}
              </Text>
              <Text style={{
                fontSize: 12,
                color: COLORS.onPrimaryContainer,
                opacity: 0.8,
              }}>
                {profile?.specialization || 'Fitness Coach'}
              </Text>
            </View>
          </View>

          {/* Profile Details */}
          <View style={{ backgroundColor: 'white', borderRadius: 12, padding: 16, gap: 12 }}>
            <View style={{ paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.surfaceContainer }}>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 4 }}>
                NAME
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>
                {profile?.name || 'N/A'}
              </Text>
            </View>

            <View style={{ paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.surfaceContainer }}>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 4 }}>
                EMAIL
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>
                {profile?.email || 'N/A'}
              </Text>
            </View>

            <View style={{ paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.surfaceContainer }}>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 4 }}>
                SPECIALIZATION
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>
                {profile?.specialization || 'Not specified'}
              </Text>
            </View>

            <View>
              <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 4 }}>
                EXPERIENCE LEVEL
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>
                {profile?.experienceLevel || 'Not specified'}
              </Text>
            </View>
          </View>
        </View>

        {/* Account Settings */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Account Settings
          </Text>

          <View style={{ gap: 8 }}>
            <TouchableOpacity style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 20 }}>🔔</Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>Notifications</Text>
              </View>
              <Text style={{ fontSize: 16 }}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 20 }}>🔒</Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>Privacy & Security</Text>
              </View>
              <Text style={{ fontSize: 16 }}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 20 }}>📱</Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>App Version</Text>
              </View>
              <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant }}>1.0.0</Text>
            </TouchableOpacity>

            <TouchableOpacity style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 20 }}>ℹ️</Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>About</Text>
              </View>
              <Text style={{ fontSize: 16 }}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* About & Help */}
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
            Support
          </Text>

          <View style={{ gap: 8 }}>
            <TouchableOpacity style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 20 }}>❓</Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>Help & FAQ</Text>
              </View>
              <Text style={{ fontSize: 16 }}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 20 }}>📞</Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onSurface }}>Contact Support</Text>
              </View>
              <Text style={{ fontSize: 16 }}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          onPress={handleLogout}
          style={{
            backgroundColor: '#FF6B6B',
            borderRadius: 12,
            paddingVertical: 16,
            alignItems: 'center',
          }}
        >
          <Text style={{
            color: 'white',
            fontWeight: '700',
            fontSize: 16,
          }}>
            LOGOUT 👋
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
