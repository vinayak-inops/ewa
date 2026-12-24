import { Stack } from 'expo-router';

export default function AttendanceLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="select-employee/index" />
      <Stack.Screen name="register-face/index" />
      <Stack.Screen name="face-punch/index" />
      <Stack.Screen name="muster/index" />
      <Stack.Screen name="month-trends/index" />
      <Stack.Screen name="day-details/index" />
      <Stack.Screen name="face-punch/punch-history/index" />
    </Stack>
  );
}
