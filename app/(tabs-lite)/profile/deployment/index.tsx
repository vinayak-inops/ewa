import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

function val(v: unknown): string {
  if (v === undefined || v === null || v === '') return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  return '—';
}

function fmtDate(s?: string) {
  if (!s) return '—';
  const d = new Date(s.includes('T') ? s : s + 'T00:00:00');
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function workOrderStatus(from?: string, to?: string): { text: string; color: string } {
  if (!from || !to) return { text: '—', color: '#6b7385' };
  const DAY = 86_400_000;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const start = new Date(from + 'T00:00:00');
  const end   = new Date(to   + 'T00:00:00');
  if (today < start) return { text: `Starts ${fmtDate(from)}`, color: '#b7791f' };
  if (today > end)   return { text: 'Expired', color: '#c53030' };
  const daysLeft = Math.round((end.getTime() - today.getTime()) / DAY) + 1;
  return {
    text: `Active · ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
    color: daysLeft <= 30 ? '#b7791f' : '#1f8a4c',
  };
}

function SectionLabel({ children, first }: { children: string; first?: boolean }) {
  return (
    <Text className={`text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mb-[10px] mx-[2px] ${first ? 'mt-1' : 'mt-5'}`}>
      {children}
    </Text>
  );
}

function DetailRow({ label, value, valueColor, missing, first }: {
  label: string; value: string; valueColor?: string; missing?: boolean; first?: boolean;
}) {
  return (
    <View className={`flex-row justify-between items-center gap-3 py-[13px] px-4 ${first ? '' : 'border-t border-[#eceef2]'}`}>
      <Text className="text-sm text-[#6b7385] shrink-0">{label}</Text>
      {missing ? (
        <View className="flex-row items-center justify-end gap-[5px] flex-1">
          <Ionicons name="remove-circle-outline" size={13} color="#9aa1ab" />
          <Text className="text-[12px] font-medium text-[#9aa1ab]" numberOfLines={1}>Not assigned</Text>
        </View>
      ) : (
        <Text
          style={{ color: valueColor ?? '#1d2433' }}
          className="text-sm font-semibold flex-1 text-right"
          numberOfLines={2}
        >
          {value}
        </Text>
      )}
    </View>
  );
}

export default function DeploymentScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const employeeId = useSelector((s: RootState) => s.role.employeeId);
  const tenantCode = useSelector((s: RootState) => s.role.org);

  const { data: profile, loading } = useGetRequest<Record<string, any>>({
    url: 'employeeDetails/deployment',
    method: 'POST',
    attendance: false,
    data: {
      employeeID: employeeId,
      tenantCode: tenantCode,
      organizationCode: tenantCode,
    },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  });

  const fullName = useMemo(() => {
    const parts = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean);
    return parts.join(' ') || 'Employee';
  }, [profile]);

  const empId = val(profile?.employeeID);
  const dep   = profile?.deployment ?? {};

  const deploymentRows: { label: string; value: string; missing: boolean }[] = [
    { label: 'Contractor',    value: val(dep?.contractor?.contractorName  ?? dep?.contractorName) },
    { label: 'Subsidiary',    value: val(dep?.subsidiary?.subsidiaryName  ?? dep?.subsidiaryName) },
    { label: 'Division',      value: val(dep?.division?.divisionName      ?? dep?.divisionName) },
    { label: 'Department',    value: val(dep?.department?.departmentName  ?? dep?.departmentName) },
    { label: 'Section',       value: val(dep?.section?.sectionName        ?? dep?.sectionName) },
    { label: 'Location',      value: val(dep?.location?.locationName      ?? dep?.locationName) },
    { label: 'Shift',         value: val(dep?.shift?.shiftName            ?? dep?.shiftName) },
    { label: 'Reporting to',  value: val(dep?.reportingManager            ?? dep?.reportingTo) },
    { label: 'Category',      value: val(dep?.category?.categoryName      ?? dep?.categoryName) },
    { label: 'Skill level',   value: val(dep?.skillLevel?.skillLevelName  ?? dep?.skillLevelName) },
    { label: 'Effective from', value: fmtDate(dep?.effectiveFrom          ?? profile?.dateOfJoining) },
  ].map(r => ({ ...r, missing: r.value === '—' }));

  const woFrom     = profile?.contractFrom;
  const woTo       = profile?.contractTo;
  const woStatus   = workOrderStatus(woFrom, woTo);
  const woValidStr = woFrom && woTo ? `${fmtDate(woFrom)} – ${fmtDate(woTo)}` : '—';

  return (
    <View className="flex-1 bg-[#f1f3f6]">
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Header ── */}
      <SafeAreaView edges={['top']} className="bg-[#0f1c2d]">
        <View className="pt-[14px] pb-[18px] px-4 flex-row items-center">
          <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/profile' as any)} className="mr-3">
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>

          <View className="flex-1">
            <Text className="text-base font-semibold text-white">Deployment</Text>
            <Text className="text-xs text-white/80 mt-[2px]">
              {fullName}
              {empId !== '—' ? (
                <Text className="text-[#4fd1a5] font-medium">{`  ·  ${empId}`}</Text>
              ) : null}
            </Text>
          </View>

          <View className="flex-row gap-[6px] items-center">
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)} className="p-1">
              <Ionicons name="notifications-outline" size={18} color="#fff" />
            </Pressable>
            <Pressable hitSlop={8} className="p-1">
              <Ionicons name="settings-outline" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      {/* ── Loading ── */}
      {loading && (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#0f1c2d" />
        </View>
      )}

      {/* ── Content ── */}
      {!loading && (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Current deployment ── */}
          <SectionLabel first>Current deployment</SectionLabel>
          <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
            {deploymentRows.map((row, i) => (
              <DetailRow key={row.label} label={row.label} value={row.value} missing={row.missing} first={i === 0} />
            ))}
          </View>

          {/* ── Work order ── */}
          <SectionLabel>Work order</SectionLabel>
          <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
            <DetailRow label="Valid"  value={woValidStr}    missing={woValidStr === '—'}  first />
            <DetailRow label="Status" value={woStatus.text} missing={woStatus.text === '—'} valueColor={woStatus.color} />
          </View>

          {/* ── Report button ── */}
          <Pressable
            onPress={() => Alert.alert('Report a mistake', 'Please contact your HR department to update your deployment details.')}
            className="flex-row items-center justify-center gap-2 rounded-[10px] border-[1.5px] border-[#1f6b3a] py-[13px] mt-5 bg-white active:bg-[#e3f1e7]"
          >
            <Ionicons name="flag-outline" size={16} color="#1f6b3a" />
            <Text className="text-sm font-semibold text-[#1f6b3a]">Report a mistake to HR</Text>
          </Pressable>

          <Text className="text-xs text-[#5b6475] mt-[10px] px-[2px]">
            Deployment is assigned by HR.
          </Text>
        </ScrollView>
      )}
    </View>
  );
}
