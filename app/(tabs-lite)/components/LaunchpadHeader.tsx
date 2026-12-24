/**
 * LaunchpadHeader
 *
 * Self-contained header for the main launchpad screen.
 * Decodes the JWT → fetches the employee profile → displays:
 *   Left  : full name (bold) + employeeID · department (muted)
 *   Right : notification bell + settings icon
 */

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Image, Pressable, StatusBar, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useEmployeeProfile } from '@/hooks/useEmployeeProfile';


// ─── Component ────────────────────────────────────────────────────────────────

export function LaunchpadHeader() {
  const router = useRouter();
  // Same profile API (employeeDetails/profile) the other headers use.
  const { employeeId, name, location } = useEmployeeProfile();
  const fullName = name === employeeId ? '' : name;
  const subtitle = [employeeId ? `ID ${employeeId}` : '', location].filter(Boolean).join('  ·  ');

  // Photo URL from profile (field name may vary by API)
  const photoUrl: string | null = null;

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#1e293b" />

      <SafeAreaView edges={['top']} className="bg-[#1e293b] border-b border-[#334155]">
        <View className="flex-row items-center justify-between px-[18px] pt-3 pb-3">

          {/* ── Left: avatar + name + subtitle (tappable → profile) ── */}
          <Pressable
            onPress={() => router.push('/(tabs-lite)/profile' as any)}
            className="flex-row items-center flex-1 mr-3 gap-3 active:opacity-70"
          >

            
            <View className="w-11 h-11 rounded-full p-[2px] bg-[#6366f1]">
              <View className="flex-1 rounded-[20px] overflow-hidden bg-[#1e293b] items-center justify-center">
                {photoUrl ? (
                  <Image
                    source={{ uri: photoUrl }}
                    className="w-10 h-10"
                    resizeMode="cover"
                  />
                ) : (
                  <>
                    {/* Body silhouette */}
                    <View className="absolute -bottom-1 w-7 h-5 rounded-tl-[14px] rounded-tr-[14px] bg-[#6366f1]" />
                    {/* Head circle */}
                    <View className="w-4 h-4 rounded-full bg-[#6366f1] mb-[2px]" />
                  </>
                )}
              </View>
            </View>

            {/* Name + ID · Department */}
            <View className="flex-1">
              <Text
                numberOfLines={1}
                className="text-white text-[16px] font-bold tracking-[0.1px]"
              >
                {fullName || 'Welcome'}
              </Text>
              {!!subtitle && (
                <Text
                  numberOfLines={1}
                  className="text-slate-400 text-[11px] font-normal mt-[2px]"
                >
                  {subtitle}
                </Text>
              )}
            </View>

          </Pressable>

          {/* ── Right: notification + settings ── */}
          <View className="flex-row items-center gap-4">
            <Pressable
              hitSlop={10}
              onPress={() => router.push('/(tabs-lite)/settings/notifications' as any)}
            >
              <Ionicons name="notifications-outline" size={20} color="#94a3b8" />
            </Pressable>
            <Pressable
              hitSlop={10}
              onPress={() => router.push('/(tabs-lite)/settings' as any)}
            >
              <Ionicons name="settings-outline" size={20} color="#94a3b8" />
            </Pressable>
          </View>

        </View>
      </SafeAreaView>
    </>
  );
}
