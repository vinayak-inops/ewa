import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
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

function fmtPhone(p: string) {
  if (!p || p === '—') return p;
  const digits = p.replace(/\D/g, '');
  if (digits.length === 10) return digits.slice(0, 5) + ' ' + digits.slice(5);
  return p;
}

function SectionLabel({ children, first }: { children: string; first?: boolean }) {
  return (
    <Text className={`text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mb-[10px] mx-[2px] ${first ? 'mt-1' : 'mt-5'}`}>
      {children}
    </Text>
  );
}

function DetailRow({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View className={`flex-row justify-between items-start gap-3 py-[13px] px-4 ${first ? '' : 'border-t border-[#eceef2]'}`}>
      <Text className="text-sm text-[#6b7385] shrink-0">{label}</Text>
      <Text className="text-sm font-semibold text-[#1d2433] flex-1 text-right" numberOfLines={3}>{value}</Text>
    </View>
  );
}

function EmergencyContactRow({ name, phone, first }: { name: string; phone: string; first?: boolean }) {
  const handleCall = () => {
    const digits = phone.replace(/\D/g, '');
    Linking.openURL(`tel:+91${digits}`).catch(() =>
      Alert.alert('Unable to call', 'Please dial ' + phone + ' manually.')
    );
  };

  return (
    <View className={`flex-row items-center gap-3 py-[13px] px-4 ${first ? '' : 'border-t border-[#eceef2]'}`}>
      <View className="flex-1">
        <Text className="text-sm font-semibold text-[#1d2433]">{name}</Text>
        <Text className="text-[13px] text-[#6b7385] mt-[3px]">{fmtPhone(phone)}</Text>
      </View>
      <Pressable
        onPress={handleCall}
        className="flex-row items-center gap-[6px] bg-[#1f6b3a] rounded-lg px-[14px] py-2 active:opacity-80"
      >
        <Ionicons name="call-outline" size={14} color="#fff" />
        <Text className="text-[13px] font-semibold text-white">Call</Text>
      </Pressable>
    </View>
  );
}

export default function ContactEmergencyScreen() {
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

  const emergencyContacts: { name: string; phone: string }[] = useMemo(() => {
    const raw = profile?.emergencyContacts ?? profile?.emergencyContact;
    if (Array.isArray(raw) && raw.length > 0) return raw;
    const name  = val(profile?.emergencyContactName);
    const phone = val(profile?.emergencyContactNumber ?? profile?.emergencyMobile);
    if (name !== '—' || phone !== '—') return [{ name, phone }];
    return [];
  }, [profile]);

  const mobile    = val(profile?.mobile ?? profile?.contactNumber ?? profile?.mobileNumber);
  const altMobile = val(profile?.alternateMobile ?? profile?.alternateNumber ?? profile?.altMobile);
  const email     = val(profile?.email ?? profile?.emailId ?? profile?.emailAddress);

  const currentAddress = val(
    profile?.address?.current ??
    profile?.currentAddress ??
    profile?.permanentAddress ??
    profile?.address
  );
  const addressVerified = profile?.address?.verified ?? true;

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
            <Text className="text-base font-semibold text-white">Contact &amp; emergency</Text>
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

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Emergency contacts ── */}
        <SectionLabel first>Emergency contacts</SectionLabel>
        <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
          {emergencyContacts.length > 0 ? (
            emergencyContacts.map((c, i) => (
              <EmergencyContactRow key={i} name={c.name} phone={c.phone} first={i === 0} />
            ))
          ) : (
            <View className="py-[18px] px-4 items-center">
              <Text className="text-[13px] text-[#9aa1ab]">No emergency contacts on file</Text>
            </View>
          )}
        </View>

        {/* ── My contact ── */}
        <SectionLabel>My contact</SectionLabel>
        <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
          <DetailRow label="Mobile"           value={fmtPhone(mobile)}    first />
          <DetailRow label="Alternate mobile" value={fmtPhone(altMobile)} />
          <DetailRow label="Email"            value={email} />
        </View>

        {/* ── Address ── */}
        <SectionLabel>Address</SectionLabel>
        <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
          <DetailRow label="Current" value={currentAddress} first />
        </View>

        {!addressVerified && (
          <View className="mt-[10px] bg-[#fff8e6] border border-[#f3dfa6] rounded-[10px] py-[10px] px-[14px]">
            <Text className="text-xs text-[#8a6100]">Address not verified yet.</Text>
          </View>
        )}

        {/* ── Report button ── */}
        <Pressable
          onPress={() => Alert.alert('Report a mistake', 'Please contact your HR department to update your contact details.')}
          className="flex-row items-center justify-center gap-2 rounded-[10px] border-[1.5px] border-[#1f6b3a] py-[13px] mt-4 bg-white active:bg-[#e3f1e7]"
        >
          <Ionicons name="flag-outline" size={16} color="#1f6b3a" />
          <Text className="text-sm font-semibold text-[#1f6b3a]">Report a mistake to HR</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
