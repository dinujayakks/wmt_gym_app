import { Stack } from 'expo-router';

export default function TrainerLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animationEnabled: true,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Trainer Dashboard' }} />
      <Stack.Screen name="schedule-session" options={{ title: 'Schedule Session' }} />
      <Stack.Screen name="bookings" options={{ title: 'Bookings' }} />
      <Stack.Screen name="sessions" options={{ title: 'Sessions' }} />
      <Stack.Screen name="members" options={{ title: 'Members' }} />
      <Stack.Screen name="member-profile" options={{ title: 'Member Profile' }} />
      <Stack.Screen name="leaderboard" options={{ title: 'Leaderboard' }} />
      <Stack.Screen name="challenges" options={{ title: 'Challenges' }} />
      <Stack.Screen name="meal-plan" options={{ title: 'Meal Plan' }} />
      <Stack.Screen name="award-points" options={{ title: 'Award Points' }} />
      <Stack.Screen name="manage-schedules" options={{ title: 'Manage Schedules' }} />
      <Stack.Screen name="slot-management" options={{ title: 'Slot Management' }} />
      <Stack.Screen name="request-leave" options={{ title: 'Request Leave' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="analytics" options={{ title: 'Member Analytics' }} />
      <Stack.Screen name="create-workout-plan" options={{ title: 'Create Workout Plan' }} />
    </Stack>
  );
}
