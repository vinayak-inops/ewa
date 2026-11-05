import { useRouter } from 'expo-router';
import { StatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HEADER_SPACER_HEIGHT, ScreenHeader } from '@/components/ui/ScreenHeader';

import { AttendanceBody } from './AttendanceBody';

export function AttendanceScreenContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleBack = () => router.push('/(tabs-lite)' as any);

  return (
    <View className="flex-1 bg-[#0B1424]">
      <StatusBar barStyle="light-content" backgroundColor="#0B1424" />

      <ScreenHeader
        title="Attendance"
        backgroundColor="#0B1424"
        onBack={handleBack}
        onNotification={() => router.push('/(tabs-lite)/settings/notifications' as any)}
        onSettings={() => router.push('/(tabs-lite)/settings' as any)}
      />

      <View style={{ height: HEADER_SPACER_HEIGHT(insets.top) }} />

      <View className="flex-1 bg-[#f8fafc] overflow-hidden">
        <AttendanceBody />
      </View>
    </View>
  );
}
