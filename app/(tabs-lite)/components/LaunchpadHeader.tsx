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
import { useMemo, useState } from 'react';
import { Image, Pressable, StatusBar, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';
import { useSelector } from 'react-redux';


// ─── Component ────────────────────────────────────────────────────────────────

export function LaunchpadHeader() {
  const router = useRouter();
  const [profile,    setProfile]    = useState<Record<string, any> | null>(null);
  const employeeId = useSelector((s: RootState) => s.role.employeeId);
  const tenantCode = useSelector((s: RootState) => s.role.org);

  // Fetch employee profile
  useGetRequest<any[]>({
    url: 'contract_employee/search',
    method: 'POST',
    data: [
      ...(tenantCode ? [{ field: 'tenantCode', operator: 'eq', value: tenantCode }] : []),
      ...(employeeId ? [{ field: 'employeeID', operator: 'eq', value: employeeId }] : []),
    ],
    enabled: !!(tenantCode && employeeId),
    dependencies: [tenantCode, employeeId],
    onSuccess: (rows) => setProfile(Array.isArray(rows) && rows.length > 0 ? rows[0] : null),
    onError:   ()     => setProfile(null),
  });

  // Derived display values
  const fullName = useMemo(() => {
    if (!profile) return '';
    const joined = [profile.firstName, profile.middleName, profile.lastName]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    return joined;
  }, [profile]);

  const department = profile?.deployment?.department?.departmentName as string | undefined;
  const displayId  = (profile?.employeeID as string) || '';

  const subtitle = [displayId, department].filter(Boolean).join('  ·  ');

  // Photo URL from profile (field name may vary by API)
  const photoUrl = useMemo(() => {
    const url = profile?.photoUrl ?? profile?.profilePhoto ?? profile?.photo ?? profile?.imageUrl;
    return typeof url === 'string' && url.startsWith('http') ? url : null;
  }, [profile]);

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
