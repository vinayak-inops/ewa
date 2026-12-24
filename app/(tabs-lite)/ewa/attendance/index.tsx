import { useRouter } from 'expo-router';
import { StatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HEADER_SPACER_HEIGHT, ScreenHeader } from '@/components/ui/ScreenHeader';
import { AttendanceBody } from '../../attendance/_components/AttendanceBody';

export default function EwaAttendancePage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-[#0a1c63]">
      <StatusBar barStyle="light-content" backgroundColor="#0a1c63" />

      <ScreenHeader
        title="Attendance"
        backgroundColor="#0a1c63"
        onBack={() => router.push('/(tabs-lite)/ewa' as any)}
        onNotification={() => router.push('/(tabs-lite)/settings/notifications' as any)}
        onSettings={() => router.push('/(tabs-lite)/settings' as any)}
      />

      <View className="" style={{ height: HEADER_SPACER_HEIGHT(insets.top) }} />

      <View className="flex-1 bg-[#f8fafc] overflow-hidden">
        <AttendanceBody />
      </View>
    </View>
  );
}
