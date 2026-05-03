import { API_BASE_URL } from './auth-api';

export type LeaveRequestItem = {
  _id: string;
  trainerId: string;
  startDate: string;
  endDate: string;
  type: 'Personal' | 'Medical' | 'Vacation' | 'Other';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedAt?: string | null;
  createdAt: string;
};

export type TrainerNotification = {
  id: string;
  kind: 'leave-request-decision';
  title: string;
  message: string;
  status: 'approved' | 'rejected';
  decisionNote: string;
  startDate: string;
  endDate: string;
  reviewedAt: string;
  createdAt: string;
  read: boolean;
};

export type TrainerSession = {
  id: string;
  trainerId: string;
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  memberIds: string[];
  selectedMemberIds?: string[];
  singleMemberId?: string | null;
  sessionType?: '1v1' | 'group';
  type: 'group' | 'personal' | 'session';
  notes?: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  cancellationReason?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type TrainerDaySchedule = {
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  isAvailable: boolean;
  startTime: string;
  endTime: string;
};

export type TrainerAvailability = {
  trainerId: string;
  sameTimeAllDays: boolean;
  days: TrainerDaySchedule[];
  updatedAt?: string | null;
};

export type TrainerAvailabilityInput = {
  sameTimeAllDays: boolean;
  days: TrainerDaySchedule[];
};

export type TrainerChallenge = {
  id: string;
  title: string;
  description: string;
  category: 'workout' | 'cardio' | 'strength' | 'consistency' | 'other';
  difficulty: 'easy' | 'medium' | 'hard';
  challengeType: 'daily' | 'one-time' | 'milestone-based';
  completionMode: 'manual' | 'progress' | 'proof';
  equipmentId: string | null;
  equipmentName: string;
  workoutGoalType: 'none' | 'duration-minutes' | 'reps' | 'sets';
  pointsReward: number;
  targetValue: number;
  targetUnit: string;
  requiresTrainerApproval: boolean;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  completionCount: number;
  createdAt: string;
  updatedAt: string;
};

export type TrainerChallengeApproval = {
  id: string;
  member: { _id: string; name: string; email: string } | null;
  challenge: TrainerChallenge | null;
  progressValue: number;
  progressDays: number;
  proofUrl: string;
  proofNote: string;
  updatedAt: string;
};

export type TrainerEquipmentOption = {
  id: string;
  name: string;
  category: 'Cardio' | 'Strength' | 'Weights' | 'Flexibility' | 'Other';
  location: string;
  maintenanceStatus: 'Good' | 'NeedsMaintenance' | 'OutOfOrder';
};

export const trainerApi = {
  // Profile
  async getProfile(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch profile');
    return response.json();
  },

  // Members
  async listMembers(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/members`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch members');
    return response.json();
  },

  async getMemberProfile(memberId: string, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/members/${memberId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch member');
    return response.json();
  },

  // Sessions/Bookings
  async createSession(input: any, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to create session');
    }
    return response.json();
  },

  async listSessions(date?: string, token?: string, all = false) {
    const url = new URL(`${API_BASE_URL}/api/trainer/sessions`);
    if (all) {
      url.searchParams.append('all', 'true');
      if (date) url.searchParams.append('date', date);
    } else if (date) {
      url.searchParams.append('date', date);
    }

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch sessions');
    return response.json() as Promise<TrainerSession[]>;
  },

  async updateSession(sessionId: string, input: Partial<TrainerSession>, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error('Failed to update session');
    return response.json() as Promise<TrainerSession>;
  },

  // Points/Gamification
  async awardPoints(memberId: string, input: any, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/members/${memberId}/award-points`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error('Failed to award points');
    return response.json();
  },

  async getLeaderboard(period: 'daily' | 'weekly' | 'monthly' = 'daily', token?: string) {
    const url = new URL(`${API_BASE_URL}/api/trainer/leaderboard`);
    url.searchParams.append('period', period);

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch leaderboard');
    return response.json();
  },

  async listChallenges(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/challenges`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch challenges');
    const json = (await response.json()) as { challenges: TrainerChallenge[] };
    return json.challenges || [];
  },

  async listChallengeEquipment(token: string) {
    const paths = ['/api/trainer/equipment', '/api/admin/equipment', '/api/member/equipment'];
    let lastError = 'Failed to fetch equipment';

    for (const path of paths) {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        if (Array.isArray(data)) {
          return data as TrainerEquipmentOption[];
        }
        return (data?.equipment || []) as TrainerEquipmentOption[];
      }

      lastError = data?.message || data?.error || lastError;
    }

    throw new Error(lastError);
  },

  async listPendingChallengeApprovals(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/user-challenges/pending-approvals`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch challenge approvals');
    const json = (await response.json()) as { pendingApprovals: TrainerChallengeApproval[] };
    return json.pendingApprovals || [];
  },

  async approveChallengeSubmission(userChallengeId: string, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/user-challenges/${userChallengeId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to approve challenge submission');
    return data as { message: string; pointsAwarded: number };
  },

  async rejectChallengeSubmission(userChallengeId: string, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/user-challenges/${userChallengeId}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to reject challenge submission');
    return data as { message: string };
  },

  async createChallenge(
    input: {
      title: string;
      description?: string;
      category?: TrainerChallenge['category'];
      difficulty?: TrainerChallenge['difficulty'];
      challengeType?: TrainerChallenge['challengeType'];
      completionMode?: TrainerChallenge['completionMode'];
      equipmentId?: string | null;
      workoutGoalType?: TrainerChallenge['workoutGoalType'];
      pointsReward: number;
      targetValue?: number;
      targetUnit?: string;
      requiresTrainerApproval?: boolean;
      startsAt?: string | null;
      endsAt?: string | null;
      isActive?: boolean;
    },
    token: string
  ) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/challenges`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to create challenge');
    return data as { message: string; challenge: TrainerChallenge };
  },

  async updateChallenge(challengeId: string, input: Partial<TrainerChallenge>, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/challenges/${challengeId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to update challenge');
    return data as { message: string; challenge: TrainerChallenge };
  },

  async deleteChallenge(challengeId: string, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/challenges/${challengeId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to delete challenge');
    return data as { message: string };
  },

  // Meal Plans
  async createMealPlan(memberId: string, input: any, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/meal-plans/${memberId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to create meal plan');
    }
    return response.json();
  },

  async getMealPlan(memberId: string, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/meal-plans/${memberId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to fetch meal plan');
    }
    return response.json();
  },

  // Get all meal plans for a member (including archived)
  async getAllMealPlansForMember(memberId: string, token: string, status: 'active' | 'archived' | 'all' = 'all') {
    const params = new URLSearchParams({ status });
    const response = await fetch(`${API_BASE_URL}/api/meal-plans/member/${memberId}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to fetch meal plans');
    }
    return response.json() as Promise<{ data: any[] }>;
  },

  // Get all workout plans for a member (including archived)
  async getAllWorkoutPlansForMember(memberId: string, token: string, status: 'active' | 'archived' | 'all' = 'all') {
    const params = new URLSearchParams({ status });
    const response = await fetch(`${API_BASE_URL}/api/workout-plans/member/${memberId}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to fetch workout plans');
    }
    return response.json() as Promise<{ data: any[] }>;
  },

  // Update a meal plan
  async updateMealPlan(planId: string, input: any, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/meal-plans/${planId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to update meal plan');
    }
    return response.json();
  },

  // Update a workout plan
  async updateWorkoutPlan(planId: string, input: any, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/workout-plans/${planId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to update workout plan');
    }
    return response.json();
  },

  // Archive a meal plan
  async archiveMealPlan(planId: string, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/meal-plans/${planId}/archive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to archive meal plan');
    }
    return response.json();
  },

  // Archive a workout plan
  async archiveWorkoutPlan(planId: string, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/workout-plans/${planId}/archive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error || 'Failed to archive workout plan');
    }
    return response.json();
  },

  // Leave Requests
  async requestLeave(input: any, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/leave-request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error('Failed to request leave');
    return response.json();
  },

  async listLeaveRequests(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/leave-request`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch leave requests');
    return response.json() as Promise<LeaveRequestItem[]>;
  },

  async getNotifications(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/notifications`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch notifications');
    return response.json() as Promise<{ unreadCount: number; notifications: TrainerNotification[] }>;
  },

  async markNotificationAsRead(notificationId: string, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to mark notification as read');
    return response.json();
  },

  async markAllNotificationsAsRead(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/notifications/read-all`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to mark all notifications as read');
    return response.json();
  },

  // Leave Balance
  async getLeaveBalance(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/leave-balance`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch leave balance');
    const data = await response.json();
    return {
      totalLeaveBalance: data.totalLeaveBalance || 0,
      usedLeaveBalance: data.usedLeaveBalance || 0,
      availableBalance: (data.totalLeaveBalance || 0) - (data.usedLeaveBalance || 0),
    };
  },

  // Schedules
  async getSchedules(token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/schedules`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error('Failed to fetch schedules');
    return response.json() as Promise<TrainerAvailability>;
  },

  async updateSchedules(input: TrainerAvailabilityInput, token: string) {
    const response = await fetch(`${API_BASE_URL}/api/trainer/schedules`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error('Failed to update schedules');
    return response.json() as Promise<TrainerAvailability>;
  },
};
