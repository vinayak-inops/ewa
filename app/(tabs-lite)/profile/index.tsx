import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDate(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function fmtDateFull(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function val(v: unknown): string {
  if (v === undefined || v === null || v === '') return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  return '—';
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionTitle({ children, danger }: { children: string; danger?: boolean }) {
  return (
    <View className="flex-row items-center gap-[5px] px-[14px] pt-3 pb-[6px]">
      {danger && <Ionicons name="alert-circle" size={13} color="#d64545" />}
      <Text className={`text-[11px] font-semibold uppercase tracking-[0.6px] ${danger ? 'text-[#d64545]' : 'text-[#6b7280]'}`}>
        {children}
      </Text>
    </View>
  );
}

function WorkRow({ label, value, green, first }: { label: string; value: string; green?: boolean; first?: boolean }) {
  return (
    <View className={`flex-row justify-between gap-3 py-[10px] ${first ? '' : 'border-t border-[#e7e9ee]'}`}>
      <Text className="text-[13px] text-[#6b7280]">{label}</Text>
      <Text
        className={`text-[13px] font-medium text-right flex-1 ${green ? 'text-[#1e7a4c]' : 'text-[#1b1f24]'}`}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

function MenuItem({
  icon, label, onPress, badge, first,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  badge?: boolean;
  first?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 px-[14px] active:opacity-70 ${first ? '' : 'border-t border-[#e7e9ee]'}`}
    >
      <View className="w-[30px] h-[30px] rounded-lg bg-[#e7f4ec] items-center justify-center">
        <Ionicons name={icon} size={16} color="#1e7a4c" />
      </View>
      <Text className="text-sm font-medium text-[#1b1f24] flex-1">{label}</Text>
      {badge && <View className="w-[7px] h-[7px] rounded-full bg-[#d64545] mr-1" />}
      <Ionicons name="chevron-forward" size={16} color="#9aa1ab" />
    </Pressable>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function LiteProfileScreen() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();

  const employeeId = useSelector((s: RootState) => s.role.employeeId);
  const tenantCode = useSelector((s: RootState) => s.role.org);

  const { data: profile, loading } = useGetRequest<Record<string, any>>({
    url: 'employeeDetails/profile',
    method: 'POST',
    attendance: false,
    data: { employeeID: employeeId, tenantCode, organizationCode: tenantCode, isActive: true },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  });

  const fullName = useMemo(() => {
    const parts = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean);
    return parts.join(' ') || 'Employee';
  }, [profile]);

  const initials     = fullName.trim().slice(0, 1).toUpperCase();
  const empId        = val(profile?.employeeID);
  const joined       = fmtDate(profile?.dateOfJoining);
  const dept         = val(profile?.deployment?.department?.departmentName);
  const designation  = val(profile?.deployment?.designation?.designationName);
  const contractor   = val(profile?.deployment?.contractor?.contractorName);
  const location     = val(profile?.deployment?.location?.locationName);
  const role         = val(profile?.workSkill?.workSkillTitle);
  const contractFrom = fmtDateFull(profile?.contractFrom);
  const contractTo   = fmtDateFull(profile?.contractTo);

  const daysLeft = useMemo(() => {
    if (!profile?.contractTo) return null;
    const diff = new Date(profile.contractTo).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / 86_400_000));
  }, [profile?.contractTo]);

  const hasAlerts = daysLeft !== null && daysLeft <= 30;

  const copyId = () => {
    if (empId !== '—') Alert.alert('Copied', `Employee ID: ${empId}`);
  };

  return (
    <View className="flex-1 bg-[#f4f6f8]">
      <StatusBar barStyle="light-content" backgroundColor="#1a2233" />

      {/* ── Header ── */}
      <SafeAreaView edges={['top']} className="bg-[#1a2233]">
        <View className="pb-4 px-5 pt-[14px] flex-row justify-between items-center">
          <View>
            <Text className="text-[20px] font-bold text-white tracking-[-0.2]">Profile</Text>
            <Text className="text-[13px] text-[#c8d2e0] mt-[3px]">
              {val(tenantCode)}{location !== '—' ? ` · ${location}` : ''}
            </Text>
          </View>
          <View className="flex-row gap-[18px] items-center">
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}>
              <Ionicons name="notifications-outline" size={22} color="#fff" />
            </Pressable>
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/settings' as any)}>
              <Ionicons name="settings-outline" size={22} color="#fff" />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      {/* ── Loading ── */}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1a2233" />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: insets.bottom + 24, gap: 16 }}
          showsVerticalScrollIndicator={false}
        >

          {/* ── Profile card ── */}
          <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">

            {/* Avatar + name */}
            <View className="pt-7 px-4 items-center">
              <View className="w-[92px] h-[92px] rounded-full bg-[#e8f2ec] border-[3px] border-[#2a6b45] items-center justify-center mb-[14px]">
                <Text className="text-[34px] font-bold text-[#1f5f3a]">{initials}</Text>
                <View className="absolute right-0 bottom-[2px] w-6 h-6 rounded-full bg-[#1f5f3a] border-[3px] border-white items-center justify-center">
                  <Ionicons name="checkmark" size={11} color="#fff" />
                </View>
              </View>
              <Text className="text-[22px] font-bold text-[#111] tracking-[-0.2]">{fullName}</Text>
              <Text className="text-sm text-[#555b63] mt-[6px]">
                {designation !== '—' ? `${designation} · ` : ''}{dept !== '—' ? dept : 'Employee'}
              </Text>
            </View>

            {/* Stats grid */}
            <View className="flex-row mt-5 border-t border-[#eceef1]">

              {/* Employee ID */}
              <View className="flex-1 py-[14px] px-1 items-center">
                <Text className="text-xs text-[#5f6670]">Employee ID</Text>
                <View className="flex-row items-center gap-[5px] mt-[6px]">
                  <Text className="text-base font-bold text-[#111]">{empId}</Text>
                  {empId !== '—' && (
                    <Pressable onPress={copyId} hitSlop={6}>
                      <Ionicons name="copy-outline" size={13} color="#5f6670" />
                    </Pressable>
                  )}
                </View>
              </View>

              <View className="w-px bg-[#eceef1] my-[10px]" />

              {/* Joined */}
              <View className="flex-1 py-[14px] px-1 items-center">
                <Text className="text-xs text-[#5f6670]">Joined</Text>
                <Text className="text-base font-bold text-[#111] mt-[6px]">{joined}</Text>
              </View>

              <View className="w-px bg-[#eceef1] my-[10px]" />

              {/* Face ID */}
              <View className="flex-1 py-[14px] px-1 items-center">
                <Text className="text-xs text-[#5f6670]">Face ID</Text>
                <View className="flex-row items-center gap-1 mt-[6px]">
                  <Ionicons name="shield-checkmark" size={15} color="#1f6b3d" />
                  <Text className="text-sm font-bold text-[#1f6b3d]">Verified</Text>
                </View>
              </View>

            </View>
          </View>

          {/* ── Gate ID / Welcome message ── */}
          {profile?.gateId ? (
            <Pressable
              onPress={() => router.push('/(tabs-lite)/profile/gate-id' as any)}
              className="bg-[#1d5c3c] rounded-xl p-3 flex-row items-center gap-3 active:opacity-[0.88]"
            >
              <View className="w-9 h-9 rounded-lg bg-white/20 items-center justify-center">
                <Ionicons name="qr-code-outline" size={20} color="#fff" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-white">Gate ID card</Text>
                <Text className="text-[11px] text-white/85 mt-[1px]">Show this QR at the plant entrance</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#fff" />
            </Pressable>
          ) : (
            <View className="bg-[#1d5c3c] rounded-xl p-3 flex-row items-center gap-3">
              <View className="w-9 h-9 rounded-lg bg-white/20 items-center justify-center shrink-0">
                <Ionicons name="person-circle-outline" size={22} color="#fff" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-white">Welcome, {profile?.firstName || 'Employee'}!</Text>
                <Text className="text-[11px] text-white/85 mt-[1px]" numberOfLines={2}>
                  {dept !== '—' ? `You're part of the ${dept} team` : 'Your profile is set up and ready'}{location !== '—' ? ` at ${location}.` : '.'}
                </Text>
              </View>
            </View>
          )}

          {/* ── Needs attention / All good ── */}
          {hasAlerts ? (
            <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
              <SectionTitle danger>Needs attention</SectionTitle>
              <View className="flex-row items-start gap-[10px] mx-[10px] mb-[10px] p-[10px] rounded-[10px] bg-[#fff4e5]">
                <View className="w-2 h-2 rounded-full bg-[#e08a1e] mt-[3px] shrink-0" />
                <View className="flex-1">
                  <Text className="text-[13px] font-semibold text-[#1b1f24]">Work order ends in {daysLeft} days</Text>
                  <Text className="text-[11px] text-[#6b7280] mt-[2px]">Ask your contractor about renewal</Text>
                </View>
                <Pressable className="px-3 py-[6px] rounded-lg border border-[#e7e9ee] bg-white shrink-0">
                  <Text className="text-xs font-semibold text-[#1b1f24]">View</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View className="bg-[#1a5c7a] rounded-xl p-3 flex-row items-center gap-3">
              <View className="w-9 h-9 rounded-lg bg-white/20 items-center justify-center shrink-0">
                <Ionicons name="checkmark-circle-outline" size={22} color="#fff" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-white">All good, {profile?.firstName || 'Employee'}!</Text>
                <Text className="text-[11px] text-white/85 mt-[1px]" numberOfLines={2}>
                  No pending actions or alerts on your profile right now.
                </Text>
              </View>
            </View>
          )}

          {/* ── Work ── */}
          <View className="bg-white rounded-[14px] border border-[#e7e9ee]">
            <SectionTitle>Work</SectionTitle>
            <View className="px-[14px] pb-[6px]">
              <WorkRow label="Department"   value={dept}        first />
              <WorkRow label="Contractor"   value={contractor} />
              <WorkRow label="Location"     value={location} />
              <WorkRow label="Role"         value={role} />
              <WorkRow label="Reporting to" value="—"           green />
              <WorkRow label="Contract"     value={contractFrom !== '—' ? `${contractFrom} – ${contractTo}` : '—'} />
            </View>
          </View>

          {/* ── My details ── */}
          <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
            <SectionTitle>My details</SectionTitle>
            <MenuItem icon="person-outline"    label="Personal details"    onPress={() => router.push('/(tabs-lite)/profile/personal-details' as any)}  first />
            <MenuItem icon="call-outline"      label="Contact & emergency" onPress={() => router.push('/(tabs-lite)/profile/contact-emergency' as any)} />
            <MenuItem icon="briefcase-outline" label="Deployment"          onPress={() => router.push('/(tabs-lite)/profile/deployment' as any)} />
            <MenuItem icon="card-outline"      label="Bank & ID"           onPress={() => router.push('/(tabs-lite)/profile/bank-id' as any)} badge />
          </View>

          {/* ── Account ── */}
          <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
            <SectionTitle>Account</SectionTitle>
            <Pressable
              onPress={() => router.push('/(tabs-lite)/profile/logout' as any)}
              className="flex-row items-center gap-3 py-3 px-[14px] active:opacity-70"
            >
              <View className="w-[30px] h-[30px] rounded-lg bg-[#fdecec] items-center justify-center">
                <Ionicons name="log-out-outline" size={16} color="#d64545" />
              </View>
              <Text className="text-sm font-medium text-[#d64545]">Log out</Text>
            </Pressable>
          </View>

        </ScrollView>
      )}
    </View>
  );
}
