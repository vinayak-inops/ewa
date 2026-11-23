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
  return String(v);
}

function fmtUan(uan: string) {
  return uan.replace(/(\d{4})(?=\d)/g, '$1 ');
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
    <View className={`flex-row justify-between items-center gap-3 py-[13px] px-4 ${first ? '' : 'border-t border-[#eceef2]'}`}>
      <Text className="text-sm text-[#6b7385] shrink-0">{label}</Text>
      <Text className="text-sm font-semibold text-[#1d2433] tracking-[0.3px] flex-1 text-right" numberOfLines={1}>{value}</Text>
    </View>
  );
}

function WarningBanner({ message }: { message: string }) {
  return (
    <View className="mt-[10px] bg-[#fff8e6] border border-[#f3dfa6] rounded-[10px] py-[10px] px-[14px]">
      <Text className="text-xs text-[#8a6100] leading-[18px]">{message}</Text>
    </View>
  );
}

export default function BankIdScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const employeeId = useSelector((s: RootState) => s.role.employeeId);
  const tenantCode = useSelector((s: RootState) => s.role.org);

  const [profile, setProfile] = useState<Record<string, any> | null>(DUMMY_PROFILE);
  const [copied, setCopied] = useState(false);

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

  const bankName      = val(profile?.bank?.bankName ?? profile?.bankName);
  const branchName    = val(profile?.bank?.branchName ?? profile?.branchName);
  const accountLast4  = val(profile?.bank?.accountLast4 ?? profile?.accountLast4);
  const ifsc          = val(profile?.bank?.ifsc ?? profile?.ifsc);
  const bankNameMatch = profile?.bank?.nameMatches ?? true;

  const aadhaarLast4  = val(profile?.ids?.aadhaarLast4 ?? profile?.aadhaarLast4);
  const panLast5      = val(profile?.ids?.panLast5 ?? profile?.panLast5);
  const idNameMatch   = profile?.ids?.nameMatches ?? true;

  const uan = val(profile?.uan ?? profile?.uanNumber);

  const handleCopy = () => {
    if (uan === '—') return;
    setCopied(true);
    Alert.alert('Copied', `UAN: ${uan}`);
    setTimeout(() => setCopied(false), 1800);
  };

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
            <Text className="text-base font-semibold text-white">Bank &amp; ID</Text>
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
        {/* ── Salary account ── */}
        <SectionLabel first>Salary account</SectionLabel>
        <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
          <DetailRow label="Bank"        value={`${bankName}${branchName !== '—' ? ` · ${branchName}` : ''}`} first />
          <DetailRow label="Account no." value={accountLast4 !== '—' ? `•••• ${accountLast4}` : '—'} />
          <DetailRow label="IFSC"        value={ifsc} />
        </View>
        {!bankNameMatch && (
          <WarningBanner message="Name on the bank account does not match your profile. Tap Report a mistake below." />
        )}

        {/* ── ID documents ── */}
        <SectionLabel>ID documents</SectionLabel>
        <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
          <DetailRow label="Aadhaar" value={aadhaarLast4 !== '—' ? `XXXX XXXX ${aadhaarLast4}` : '—'} first />
          <DetailRow label="PAN"     value={panLast5 !== '—' ? `XXXXX${panLast5}` : '—'} />
        </View>
        {!idNameMatch && (
          <WarningBanner message="Name on Aadhaar and PAN does not match your profile. Tap Report a mistake below." />
        )}

        {/* ── PF / UAN ── */}
        <SectionLabel>PF / UAN</SectionLabel>
        <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
          <View className="flex-row items-center justify-between py-[14px] px-4">
            <View>
              <Text className="text-[13px] text-[#6b7385]">UAN</Text>
              <Text className="text-[17px] font-bold text-[#1d2433] tracking-[0.5px] mt-[2px]">
                {uan !== '—' ? fmtUan(uan) : '—'}
              </Text>
            </View>
            <Pressable
              onPress={handleCopy}
              className={`flex-row items-center gap-[6px] rounded-lg border-[1.5px] border-[#1f6b3a] px-3 py-[7px] ${copied ? 'bg-[#1f6b3a]' : 'bg-white active:bg-[#e3f1e7]'}`}
            >
              <Ionicons name="copy-outline" size={14} color={copied ? '#fff' : '#1f6b3a'} />
              <Text className={`text-[13px] font-semibold ${copied ? 'text-white' : 'text-[#1f6b3a]'}`}>
                {copied ? 'Copied' : 'Copy'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* ── Report button ── */}
        <Pressable
          onPress={() => Alert.alert('Report a mistake', 'Please contact your HR department to update your bank or ID details.')}
          className="flex-row items-center justify-center gap-2 rounded-[10px] border-[1.5px] border-[#1f6b3a] py-[13px] mt-5 bg-white active:bg-[#e3f1e7]"
        >
          <Ionicons name="flag-outline" size={16} color="#1f6b3a" />
          <Text className="text-sm font-semibold text-[#1f6b3a]">Report a mistake to HR</Text>
        </Pressable>

        <Text className="text-xs text-[#5b6475] mt-[10px] px-[2px]">
          Numbers are partly hidden for your security.
        </Text>
      </ScrollView>
    </View>
  );
}
