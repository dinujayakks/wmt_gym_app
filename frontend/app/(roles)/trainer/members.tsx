import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, FlatList, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { getAuthState } from '@/lib/auth-state';
import { trainerApi } from '@/lib/trainer-api';
import { LinearGradient } from 'expo-linear-gradient';
import { PageHeader } from '@/components/ui/trainer-dashboard';

const COLORS = {
  primary: '#4ED800',
  primaryContainer: '#D3E7B0',
  onPrimaryContainer: '#226900',
  surface: '#F5F5F5',
  surfaceContainer: '#E8E8E8',
  onSurface: '#1C1C1C',
  onSurfaceVariant: '#49454E',
};

export default function MembersPage() {
  const router = useRouter();
  const [members, setMembers] = useState<any[]>([]);
  const [filteredMembers, setFilteredMembers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMembers();
  }, []);

  useEffect(() => {
    const filtered = members.filter((m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase())
    );
    setFilteredMembers(filtered);
  }, [search, members]);

  const loadMembers = async () => {
    try {
      setLoading(true);
      const authState = getAuthState();
      if (!authState?.token) return;
      const data = await trainerApi.listMembers(authState.token);
      setMembers(data || []);
      setFilteredMembers(data || []);
    } catch (error) {
      console.error('Error loading members:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.surface }}>
      <PageHeader
        title="Members"
        subtitle={`${members.length} members assigned`}
        onBack={() => router.back()}
      />

      {/* Search */}
      <View style={{ paddingHorizontal: 16, paddingVertical: 16 }}>
        <View style={{
          backgroundColor: 'white',
          borderRadius: 12,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
          borderWidth: 1,
          borderColor: COLORS.surfaceContainer,
        }}>
          <Text style={{ fontSize: 18, marginRight: 8 }}>🔍</Text>
          <TextInput
            style={{
              flex: 1,
              paddingVertical: 12,
              fontSize: 14,
              color: COLORS.onSurface,
            }}
            placeholder="Search members..."
            value={search}
            onChangeText={setSearch}
            placeholderTextColor={COLORS.onSurfaceVariant}
          />
        </View>
      </View>

      {/* Members List */}
      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item._id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              onPress={() => router.push({
                pathname: '/(roles)/trainer/member-profile',
                params: { memberId: item._id },
              })}
              style={{ borderRadius: 12, marginBottom: 10, overflow: 'hidden' }}
            >
              <LinearGradient
                colors={index % 2 === 0 ? ['#ffffff', '#eef7ff'] : ['#ffffff', '#f4f5ff']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  borderRadius: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderWidth: 1,
                  borderColor: '#e3eaf2',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.1,
                  shadowRadius: 10,
                  elevation: 4,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <View style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: '#1b8f2f',
                    marginRight: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <Text style={{
                      fontSize: 11,
                      fontWeight: 'bold',
                      color: '#ffffff',
                      textAlign: 'center',
                    }}>
                      #{index + 1}
                    </Text>
                  </View>
                  <View style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: COLORS.primaryContainer,
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 12,
                  }}>
                    <Text style={{ color: COLORS.onPrimaryContainer, fontWeight: '600' }}>
                      {item.name[0]}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.onSurface }}>
                      {item.name}
                    </Text>
                    <Text style={{ fontSize: 11, color: COLORS.onSurfaceVariant }}>
                      {item.email}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{
                    backgroundColor: '#ffffffcc',
                    borderWidth: 1,
                    borderColor: '#dde7d7',
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 20,
                  }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: COLORS.onPrimaryContainer }}>
                      {item.points || 0}pts
                    </Text>
                  </View>
                  <Text style={{ fontSize: 16 }}>›</Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={{ paddingVertical: 40, alignItems: 'center' }}>
              <Text style={{ color: COLORS.onSurfaceVariant }}>No members found</Text>
            </View>
          }
        />
      )}
    </View>
  );
}
