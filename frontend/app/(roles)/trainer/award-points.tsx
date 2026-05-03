import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, FlatList } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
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

const POINT_OPTIONS = [
  { id: '10', label: 'Daily Streak', value: 10, icon: '⚡' },
  { id: '25', label: 'Workout Complete', value: 25, icon: '💪' },
  { id: '50', label: 'Monthly Challenge', value: 50, icon: '🏆' },
  { id: '100', label: 'Milestone Achieved', value: 100, icon: '⭐' },
];

export default function AwardPointsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { memberId, memberName } = useLocalSearchParams<{ memberId: string; memberName: string }>();
  
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [customPoints, setCustomPoints] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAwardPoints = async () => {
    const points = selectedOption === 'custom' ? parseInt(customPoints) : parseInt(selectedOption || '0');
    
    if (!points || points <= 0) {
      Alert.alert('Error', 'Please select or enter valid points');
      return;
    }

    setLoading(true);
    try {
      const authState = getAuthState();
      if (!authState?.token || !memberId) return;

      await trainerApi.awardPoints(
        memberId,
        {
          points,
          reason: reason || 'Achievement unlocked',
        },
        authState.token
      );

      Alert.alert('Success', `${points} points awarded to ${memberName}!`);
      router.back();
    } catch (error) {
      Alert.alert('Error', 'Failed to award points');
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
      <View style={{ paddingHorizontal: 16, paddingTop: Math.max(insets.top, 16), paddingBottom: 20, backgroundColor: COLORS.primary, borderBottomWidth: 1, borderBottomColor: COLORS.primaryContainer }}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 20, color: COLORS.onPrimaryContainer }}>‹</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 28, fontWeight: 'bold', color: COLORS.onPrimaryContainer }}>Award Points</Text>
        <Text style={{ fontSize: 12, color: COLORS.onPrimaryContainer, opacity: 0.8, marginTop: 4 }}>
          Recognize {memberName}'s achievements
        </Text>
      </View>

      <View style={{ padding: 16 }}>
        {/* Member Info Card */}
        <View style={{
          backgroundColor: COLORS.primaryContainer,
          borderRadius: 16,
          padding: 16,
          marginBottom: 24,
          flexDirection: 'row',
          alignItems: 'center',
        }}>
          <View style={{
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: COLORS.primary,
            justifyContent: 'center',
            alignItems: 'center',
            marginRight: 16,
          }}>
            <Text style={{ fontSize: 24 }}>⭐</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.onPrimaryContainer }}>
              {memberName}
            </Text>
            <Text style={{ fontSize: 11, color: COLORS.onPrimaryContainer, opacity: 0.8 }}>
              Ready to be rewarded
            </Text>
          </View>
        </View>

        {/* Points Options */}
        <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 12, textTransform: 'uppercase' }}>
          Select Points to Award
        </Text>

        <FlatList
          scrollEnabled={false}
          data={POINT_OPTIONS}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => {
                setSelectedOption(item.id);
                setCustomPoints('');
              }}
              style={{
                backgroundColor: selectedOption === item.id ? COLORS.primary : 'white',
                borderRadius: 12,
                padding: 16,
                marginBottom: 10,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: selectedOption === item.id ? COLORS.onPrimaryContainer : COLORS.primaryContainer,
                justifyContent: 'center',
                alignItems: 'center',
              }}>
                <Text style={{ fontSize: 20 }}>{item.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{
                  fontSize: 16,
                  fontWeight: 'bold',
                  color: selectedOption === item.id ? COLORS.onPrimaryContainer : COLORS.onSurface,
                }}>
                  +{item.value}
                </Text>
                <Text style={{
                  fontSize: 11,
                  color: selectedOption === item.id ? COLORS.onPrimaryContainer : COLORS.onSurfaceVariant,
                  fontWeight: '500',
                }}>
                  {item.label}
                </Text>
              </View>
              <Text style={{
                fontSize: 18,
                color: selectedOption === item.id ? COLORS.onPrimaryContainer : COLORS.onSurfaceVariant,
              }}>
                {selectedOption === item.id ? '✓' : '○'}
              </Text>
            </TouchableOpacity>
          )}
        />

        {/* Custom Points */}
        <View style={{ marginTop: 20, marginBottom: 20 }}>
          <Text style={{ fontSize: 12, color: COLORS.onSurfaceVariant, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' }}>
            Or Enter Custom Points
          </Text>
          <TextInput
            style={{
              backgroundColor: 'white',
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 12,
              fontSize: 16,
              fontWeight: '600',
              color: COLORS.onSurface,
            }}
            placeholder="Enter points amount"
            keyboardType="number-pad"
            value={customPoints}
            onChangeText={(text) => {
              setCustomPoints(text);
              if (text.trim()) {
                setSelectedOption('custom');
              }
            }}
          />
        </View>

        {/* Reason */}
        <View style={{ marginBottom: 20 }}>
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
              minHeight: 80,
              textAlignVertical: 'top',
            }}
            placeholder="Why are you awarding these points?"
            multiline
            value={reason}
            onChangeText={setReason}
          />
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          onPress={handleAwardPoints}
          disabled={loading || (!selectedOption && !customPoints)}
          style={{
            backgroundColor: selectedOption || customPoints ? COLORS.primary : COLORS.primaryContainer,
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
            {loading ? 'AWARDING...' : 'AWARD POINTS'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
