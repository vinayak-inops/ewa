import AsyncStorage from '@react-native-async-storage/async-storage';
import { bffLogout } from '@/hooks/auth/bff-session';
import { clearBiometricSession } from '@/hooks/auth/biometric-session';
import { clearAuthTokens } from '@/hooks/auth/token-store';
import { AppDispatch, RootState } from '@/store';
import { clearRole } from '@/store/slices/roleSlice';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StatusBar, Text, View } from 'react-native';
import { Toggle } from '@/components/ui/Toggle';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import { DUMMY_PROFILE } from '../_dummyProfile';

export default function LogoutScreen() {
  const router   = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const insets   = useSafeAreaInsets();

  const employeeId = useSelector((s: RootState) => s.role.employeeId);

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [allDevices,   setAllDevices]   = useState(false);

  const fullName = useMemo(() => {
    const parts = [DUMMY_PROFILE.firstName, DUMMY_PROFILE.middleName, DUMMY_PROFILE.lastName].filter(Boolean);
    return parts.join(' ') || 'Employee';
  }, []);

  const empId   = employeeId || DUMMY_PROFILE.employeeID;
  const initial = fullName.trim().slice(0, 1).toUpperCase();

  const performLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try { await bffLogout(); } catch {}
    await clearBiometricSession();
    await clearAuthTokens();
    // Recently picked employees belong to this user; don't leak them to the next login.
    await AsyncStorage.removeItem('face-punch:recent-employees').catch(() => {});
    dispatch(clearRole());
    router.replace('/(auth)/login');
  };

  return (
    <View className="flex-1 bg-[#f1f3f6]">
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Navy top (header + hero) ── */}
      <SafeAreaView edges={['top']} className="bg-[#0f1c2d] pb-[72px]">
        {/* Header */}
        <View className="flex-row items-center gap-3 p-[14px] px-4">
          <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/profile' as any)} className="p-1">
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>
          <View>
            <Text className="text-base font-semibold text-white">Log out</Text>
            <Text className="text-xs text-white/75 mt-[2px]">Secure sign out</Text>
          </View>
        </View>

        {/* Hero */}
        <View className="items-center px-6 pt-[10px]">
          <View className="w-[84px] h-[84px] rounded-full bg-[#4fd1a5]/20 items-center justify-center mb-[18px]">
            <View className="w-[60px] h-[60px] rounded-full bg-[#1f6b3a] items-center justify-center elevation-6 shadow-black/25">
              <Ionicons name="lock-closed" size={26} color="#fff" />
            </View>
          </View>
          <Text className="text-[20px] font-bold text-white">Sign out securely</Text>
          <Text className="text-[13px] text-[#c9d2e8] leading-5 mt-2 text-center">
            Your salary, EWA and bank details will be{'\n'}removed from this phone.
          </Text>
        </View>
      </SafeAreaView>

      {/* ── Cards (overlap the navy) ── */}
      <View className="flex-1 px-4 -mt-[52px]">

        {/* Session card */}
        <View className="bg-white rounded-xl p-[14px] px-4 flex-row items-center gap-3 shadow-sm elevation-3 shadow-black/[0.08]">
          <View className="w-[42px] h-[42px] rounded-full bg-[#e3f1e7] border-[1.5px] border-[#1f6b3a] items-center justify-center shrink-0">
            <Text className="text-base font-bold text-[#1f6b3a]">{initial}</Text>
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-[15px] font-semibold text-[#1d2433]" numberOfLines={1}>{fullName}</Text>
            <Text className="text-xs text-[#6b7385] mt-[2px] leading-[18px]">
              ID {empId} · Logged in on this phone
            </Text>
          </View>
          <View className="bg-[#e3f1e7] rounded-full px-[10px] py-1 flex-row items-center gap-[5px] shrink-0">
            <View className="w-[6px] h-[6px] rounded-full bg-[#1f8a4c]" />
            <Text className="text-[11px] font-semibold text-[#1f8a4c]">Active</Text>
          </View>
        </View>

        {/* Toggle card */}
        <View className="bg-white rounded-xl p-[14px] px-4 flex-row items-center gap-3 mt-3 shadow-sm elevation-3 shadow-black/[0.08]">
          <View className="flex-1">
            <Text className="text-sm font-semibold text-[#1d2433]">Log out of all devices</Text>
            <Text className="text-xs text-[#6b7385] mt-[2px]">Use if you lost a phone or shared your login</Text>
          </View>
          <Toggle value={allDevices} onValueChange={setAllDevices} />
        </View>

        {/* Bottom actions */}
        <View className="mt-auto pt-6" style={{ paddingBottom: Math.max(insets.bottom, 20) }}>
          <Pressable
            onPress={performLogout}
            disabled={isLoggingOut}
            className={`w-full rounded-[10px] py-[15px] flex-row items-center justify-center gap-2 active:opacity-85 ${isLoggingOut ? 'bg-[#9b1c1c]' : 'bg-[#b3261e]'}`}
          >
            {isLoggingOut ? (
              <Text className="text-[15px] font-semibold text-white">Signing out…</Text>
            ) : (
              <>
                <Ionicons name="lock-closed-outline" size={16} color="#fff" />
                <Text className="text-[15px] font-semibold text-white">
                  {allDevices ? 'Log out of all devices' : 'Log out securely'}
                </Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={() => router.navigate('/(tabs-lite)/profile' as any)}
            disabled={isLoggingOut}
            className="py-[14px] items-center mt-[6px] active:opacity-60"
          >
            <Text className="text-sm font-semibold text-[#1d2433]">Cancel</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
