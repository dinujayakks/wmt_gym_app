import { API_BASE_URL } from './auth-api';

// ============================== TYPES ==============================

export interface TrainerScheduleDay {
  day: string;
  isAvailable: boolean;
  startTime: string;
  endTime: string;
  ptStartTime?: string;
  ptEndTime?: string;
  maxMemberMinutesPerDay?: number;
}

export interface TrainerAvailabilityForDate {
  date: string;
  day: TrainerScheduleDay | null;
  sessions: Array<Pick<Session, 'startTime' | 'endTime' | 'sessionType' | 'status' | 'name' | 'memberIds' | 'singleMemberId'>>;
  trainer: { _id: string; name: string; email: string };
}

export interface TrainerSchedule {
  _id: string;
  trainerId: string;
  sameTimeAllDays: boolean;
  days: TrainerScheduleDay[];
}

export interface MemberAssignment {
  _id: string;
  trainerId: { _id: string; name: string; email: string; googleId?: string };
  memberId: string;
  allocatedPTHours: number;
  usedPTHours: number;
  remainingPTHours: number;
  status: 'active' | 'paused' | 'inactive';
  notes: string;
  startDate: string;
  endDate: string | null;
  createdAt: string;
}

export interface SessionPayload {
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  sessionType: '1v1' | 'group';
  singleMemberId?: string;
  ptHoursAllocated?: number;
  memberIds?: string[];
  notes?: string;
}

export interface Session {
  _id: string;
  trainerId: string | { _id: string; name: string; email: string };
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  memberIds: string[];
  singleMemberId: string | null;
  sessionType: '1v1' | 'group';
  ptHoursAllocated: number;
  notes: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'rescheduled' | 'no-show';
  cancellationReason: string;
  originalSessionId: string | null;
  rescheduleId: string | null;
  createdAt: string;
}

export interface SessionReschedule {
  _id: string;
  originalSessionId: string | Session;
  newSessionId: string | Session | null;
  initiatedBy: string;
  initiatedByRole: 'trainer' | 'member' | 'admin';
  originalDate: string;
  originalStartTime: string;
  originalEndTime: string;
  newDate: string;
  newStartTime: string;
  newEndTime: string;
  reason: string;
  status: 'pending' | 'accepted' | 'declined' | 'confirmed';
  declineReason: string;
  trainerId: string | { _id: string; name: string; email: string };
  memberId: string | null;
  createdAt: string;
}

export interface Notification {
  _id: string;
  recipientId: string;
  senderId: string | null;
  type: string;
  title: string;
  message: string;
  relatedEntityId: string | null;
  relatedEntityType: string | null;
  data: Record<string, any>;
  isRead: boolean;
  readAt: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  actions: Array<{ label: string; actionType: string; actionData: Record<string, any> }>;
  createdAt: string;
}

// ============================== SCHEDULING API ==============================

export const schedulingApi = {
  // ============== TRAINER ENDPOINTS ==============

  /**
   * Get trainer's weekly schedule
   */
  async getSchedule(token: string): Promise<{ message: string; schedule: TrainerSchedule }> {
    const response = await fetch(`${API_BASE_URL}/api/scheduling/trainer/schedule`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch schedule');
    }

    return response.json();
  },

  /**
   * Update trainer's weekly schedule
   */
  async updateSchedule(
    days: TrainerScheduleDay[],
    dateOverrides?: any[],
    token?: string
  ): Promise<{ message: string; schedule: TrainerSchedule }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/trainer/schedule`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ days, dateOverrides }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to update schedule');
    }

    return response.json();
  },

  /**
   * Get all members assigned to trainer with PT hours
   */
  async getAssignments(token: string): Promise<{
    message: string;
    assignments: MemberAssignment[];
    stats: Record<string, any>;
  }> {
    const response = await fetch(`${API_BASE_URL}/api/scheduling/trainer/assignments`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch assignments');
    }

    return response.json();
  },

  /**
   * Assign member with PT hours
   */
  async assignMember(
    memberId: string,
    allocatedPTHours: number,
    notes?: string,
    token?: string
  ): Promise<{ message: string; assignment: MemberAssignment }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/trainer/assignments/${memberId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ allocatedPTHours, notes }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to assign member');
    }

    return response.json();
  },

  /**
   * Update PT hours for existing assignment
   */
  async updateAssignment(
    memberId: string,
    allocatedPTHours: number,
    notes?: string,
    token?: string
  ): Promise<{ message: string; assignment: MemberAssignment }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(
      `${API_BASE_URL}/api/scheduling/trainer/assignments/${memberId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ allocatedPTHours, notes }),
      }
    );

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to update assignment');
    }

    return response.json();
  },

  /**
   * Remove/pause member assignment
   */
  async removeAssignment(memberId: string, token?: string): Promise<{ message: string }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(
      `${API_BASE_URL}/api/scheduling/trainer/assignments/${memberId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to remove assignment');
    }

    return response.json();
  },

  /**
   * Create a new session (1v1 or group)
   */
  async createSession(
    payload: SessionPayload,
    token?: string
  ): Promise<{ message: string; session: Session }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/trainer/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to create session');
    }

    return response.json();
  },

  /**
   * Get trainer's sessions
   */
  async getSessions(
    filters?: { date?: string; status?: string; sessionType?: string },
    token?: string
  ): Promise<{ message: string; sessions: Session[]; count: number }> {
    if (!token) throw new Error('Token required');

    const url = new URL(`${API_BASE_URL}/api/scheduling/trainer/sessions`);
    if (filters?.date) url.searchParams.append('date', filters.date);
    if (filters?.status) url.searchParams.append('status', filters.status);
    if (filters?.sessionType) url.searchParams.append('sessionType', filters.sessionType);

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch sessions');
    }

    return response.json();
  },

  /**
   * Update session details
   */
  async updateSession(
    sessionId: string,
    updates: Partial<SessionPayload>,
    token?: string
  ): Promise<{ message: string; session: Session }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/trainer/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(updates),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to update session');
    }

    return response.json();
  },

  /**
   * Reschedule a session
   */
  async rescheduleSession(
    sessionId: string,
    newDate: string,
    newStartTime: string,
    newEndTime: string,
    reason: string,
    token?: string
  ): Promise<{ message: string; reschedule: SessionReschedule }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(
      `${API_BASE_URL}/api/scheduling/trainer/sessions/${sessionId}/reschedule`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newDate, newStartTime, newEndTime, reason }),
      }
    );

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to reschedule session');
    }

    return response.json();
  },

  /**
   * Get pending reschedule requests
   */
  async getReschedules(
    filters?: { status?: string },
    token?: string
  ): Promise<{ message: string; reschedules: SessionReschedule[] }> {
    if (!token) throw new Error('Token required');

    const url = new URL(`${API_BASE_URL}/api/scheduling/trainer/reschedules`);
    if (filters?.status) url.searchParams.append('status', filters.status);

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch reschedules');
    }

    return response.json();
  },

  /**
   * Confirm reschedule (create new session)
   */
  async confirmReschedule(
    rescheduleId: string,
    token?: string
  ): Promise<{ message: string; newSession: Session }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(
      `${API_BASE_URL}/api/scheduling/trainer/reschedules/${rescheduleId}/confirm`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to confirm reschedule');
    }

    return response.json();
  },

  // ============== MEMBER ENDPOINTS ==============

  /**
   * Get assigned trainer details
   */
  async getAssignedTrainer(
    token?: string
  ): Promise<{
    message: string;
    assignment: MemberAssignment | null;
    trainer: { _id: string; name: string; email: string } | null;
    ptHours: { allocated: number; used: number; remaining: number };
  }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/member/trainer`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch trainer');
    }

    return response.json();
  },

  /**
   * Get available PT hours with trainer
   */
  async getPTHours(token?: string): Promise<{
    message: string;
    trainerId: string;
    trainerName: string;
    allocatedPTHours: number;
    usedPTHours: number;
    remainingPTHours: number;
    notes: string;
  }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/member/pt-hours`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch PT hours');
    }

    return response.json();
  },

  /**
   * Get trainer availability (PT window + booked sessions) for a specific date
   */
  async getTrainerAvailability(
    date?: string,
    token?: string
  ): Promise<{ message: string; date: string; day: TrainerScheduleDay | null; sessions: TrainerAvailabilityForDate['sessions']; trainer: TrainerAvailabilityForDate['trainer'] }> {
    if (!token) throw new Error('Token required');

    const url = new URL(`${API_BASE_URL}/api/scheduling/member/trainer/availability`);
    if (date) url.searchParams.append('date', date);

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch trainer availability');
    }

    return response.json();
  },

  /**
   * Book a 1v1 personal training session
   */
  async bookPersonalSession(
    date: string,
    startTime: string,
    endTime: string,
    ptHoursAllocated: number,
    sessionName?: string,
    token?: string
  ): Promise<{ message: string; session: Session }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/member/sessions/1v1/book`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        date,
        startTime,
        endTime,
        ptHoursAllocated,
        sessionName: sessionName || '1v1 Personal Training',
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to book session');
    }

    return response.json();
  },

  /**
   * Get member's sessions
   */
  async getMemberSessions(token?: string): Promise<{
    message: string;
    sessions: Session[];
    count: number;
  }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/member/sessions`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch sessions');
    }

    return response.json();
  },

  /**
   * Cancel a session
   */
  async cancelSession(
    sessionId: string,
    cancellationReason?: string,
    token?: string
  ): Promise<{ message: string; session: Session }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(`${API_BASE_URL}/api/scheduling/member/sessions/${sessionId}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ cancellationReason }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to cancel session');
    }

    return response.json();
  },

  /**
   * Get reschedule notifications
   */
  async getMemberReschedules(
    filters?: { status?: string },
    token?: string
  ): Promise<{ message: string; reschedules: SessionReschedule[] }> {
    if (!token) throw new Error('Token required');

    const url = new URL(`${API_BASE_URL}/api/scheduling/member/reschedules`);
    if (filters?.status) url.searchParams.append('status', filters.status);

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to fetch reschedules');
    }

    return response.json();
  },

  /**
   * Accept a reschedule offer
   */
  async acceptReschedule(
    rescheduleId: string,
    token?: string
  ): Promise<{ message: string; reschedule: SessionReschedule }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(
      `${API_BASE_URL}/api/scheduling/member/reschedules/${rescheduleId}/accept`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to accept reschedule');
    }

    return response.json();
  },

  /**
   * Decline a reschedule offer
   */
  async declineReschedule(
    rescheduleId: string,
    declineReason?: string,
    token?: string
  ): Promise<{ message: string; reschedule: SessionReschedule }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(
      `${API_BASE_URL}/api/scheduling/member/reschedules/${rescheduleId}/decline`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ declineReason }),
      }
    );

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to decline reschedule');
    }

    return response.json();
  },

  // ============== ADMIN ENDPOINTS ==============

  /**
   * Update member premium status
   */
  async updateMemberPremium(
    memberId: string,
    isPremium: boolean,
    reason?: string,
    token?: string
  ): Promise<{
    message: string;
    member: { id: string; name: string; email: string; memberType: string };
  }> {
    if (!token) throw new Error('Token required');

    const response = await fetch(
      `${API_BASE_URL}/api/scheduling/admin/members/${memberId}/premium`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isPremium, reason }),
      }
    );

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.message || 'Failed to update member premium status');
    }

    return response.json();
  },
};
