import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';
import { DUMMY_PROFILE } from '../_dummyProfile';

function val(v: unknown): string {
  if (v === undefined || v === null || v === '') return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  return '—';
}

function fmtDateFull(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function capitalize(s: string) {
  if (!s || s === '—') return s;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function DetailRow({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View className={`flex-row justify-between items-start gap-3 py-[13px] px-4 ${first ? '' : 'border-t border-[#e7e9ee]'}`}>
      <Text className="text-[13px] text-[#6b7280] flex-1">{label}</Text>
      <Text className="text-[13px] font-medium text-[#1b1f24] flex-1 text-right" numberOfLines={2}>{value}</Text>
    </View>
  );
}

export default function PersonalDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const employeeId = useSelector((s: RootState) => s.role.employeeId);
  const tenantCode = useSelector((s: RootState) => s.role.org);

  const [profile, setProfile] = useState<Record<string, any> | null>(DUMMY_PROFILE);

  const { data: rows } = useGetRequest<any[]>({
    url: 'contract_employee/search',
    method: 'POST',
    data: [
      ...(tenantCode ? [{ field: 'tenantCode', operator: 'eq', value: tenantCode }] : []),
      ...(employeeId ? [{ field: 'employeeID', operator: 'eq', value: employeeId }] : []),
    ],
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  });

  useEffect(() => {
    if (Array.isArray(rows) && rows.length > 0) setProfile(rows[0]);
  }, [rows]);

  const fullName = useMemo(() => {
    const parts = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean);
    return parts.join(' ') || 'Employee';
  }, [profile]);

  const empId = val(profile?.employeeID);

  const details = [
    { label: 'Full name',        value: fullName },
    { label: 'Father / husband', value: val(profile?.fatherHusbandName) },
    { label: 'Gender',           value: capitalize(val(profile?.gender)) },
    { label: 'Date of birth',    value: fmtDateFull(profile?.birthDate) },
    { label: 'Blood group',      value: val(profile?.bloodGroup) },
    { label: 'Marital status',   value: capitalize(val(profile?.maritalStatus)) },
  ];

  return (
    <View className="flex-1 bg-[#f4f6f8]">
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Header ── */}
      <SafeAreaView edges={['top']} className="bg-[#0f1c2d]">
        <View className="pt-[14px] pb-[18px] px-5 flex-row items-center justify-between">
          <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/profile' as any)} className="mr-3">
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>

          <View className="flex-1">
            <Text className="text-[18px] font-bold text-white tracking-[-0.2]">Personal details</Text>
            <Text className="text-[12px] text-[#a3b4cc] mt-[3px]">
              {fullName}
              {empId !== '—' ? (
                <Text className="text-[#4fd1a5]">{`  ·  ${empId}`}</Text>
              ) : null}
            </Text>
          </View>

          <View className="flex-row gap-[18px] items-center">
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}>
              <Ionicons name="notifications-outline" size={22} color="#fff" />
            </Pressable>
            <Pressable hitSlop={8}>
              <Ionicons name="settings-outline" size={22} color="#fff" />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: insets.bottom + 24, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section label ── */}
        <Text className="text-[11px] font-semibold text-[#6b7280] uppercase tracking-[0.8px] mb-1">
          About you
        </Text>

        {/* ── Details card ── */}
        <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
          {details.map((row, i) => (
            <DetailRow key={row.label} label={row.label} value={row.value} first={i === 0} />
          ))}
        </View>

        {/* ── Report button ── */}
        <Pressable
          onPress={() => Alert.alert('Report a mistake', 'Please contact your HR department to update your personal details.')}
          className="flex-row items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#1e7a4c] py-[14px] bg-white active:bg-[#f0faf4]"
        >
          <Ionicons name="flag-outline" size={16} color="#1e7a4c" />
          <Text className="text-sm font-semibold text-[#1e7a4c]">Report a mistake to HR</Text>
        </Pressable>

        {/* ── Note ── */}
        <Text className="text-[12px] text-[#9aa1ab] text-center -mt-1">
          These details are managed by HR.
        </Text>
      </ScrollView>
    </View>
  );
}
