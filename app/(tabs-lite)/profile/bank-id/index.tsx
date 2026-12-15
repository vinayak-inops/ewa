import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

function val(v: unknown): string {
  if (v === undefined || v === null || v === '') return '';
  return String(v);
}

function fmtUan(uan: string) {
  return uan.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function maskAccount(account: string) {
  if (!account) return '—';
  const digits = account.replace(/\D/g, '');
  if (digits.length < 4) return account;
  return `•••• ${digits.slice(-4)}`;
}

function SectionLabel({ children, first }: { children: string; first?: boolean }) {
  return (
    <Text className={`text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mb-[10px] mx-[2px] ${first ? 'mt-1' : 'mt-5'}`}>
      {children}
    </Text>
  );
}

function DetailRow({ label, value, missing, first }: {
  label: string; value: string; missing?: boolean; first?: boolean;
}) {
  return (
    <View className={`flex-row justify-between items-center gap-3 py-[13px] px-4 ${first ? '' : 'border-t border-[#eceef2]'}`}>
      <Text className="text-sm text-[#6b7385] shrink-0">{label}</Text>
      {missing ? (
        <View className="flex-row items-center justify-end gap-[5px] flex-1">
          <Ionicons name="alert-circle-outline" size={13} color="#b7791f" />
          <Text className="text-[12px] font-medium text-[#b7791f]" numberOfLines={1}>Not entered yet</Text>
        </View>
      ) : (
        <Text className="text-sm font-semibold text-[#1d2433] tracking-[0.3px] flex-1 text-right" numberOfLines={1}>{value}</Text>
      )}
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

  const [copied, setCopied] = useState(false);

  const { data: bankData, loading: bankLoading } = useGetRequest<Record<string, any>>({
    url: 'employeeDetails/bankDetails',
    method: 'POST',
    attendance: false,
    data: { employeeID: employeeId, tenantCode, organizationCode: tenantCode },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  });

  const { data: idData, loading: idLoading } = useGetRequest<Record<string, any>>({
    url: 'employeeDetails/identityNumbers',
    method: 'POST',
    attendance: false,
    data: { employeeID: employeeId, tenantCode, organizationCode: tenantCode },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  });

  const loading = bankLoading || idLoading;

  // ── Bank ──────────────────────────────────────────────────────────────────
  const bank        = bankData?.bankDetails ?? {};
  const bankName    = val(bank.bankName);
  const branchName  = val(bank.branchName);
  const accountNo   = val(bank.accountNumber);
  const ifsc        = val(bank.ifscCode);
  const bankNameMatch = bank.nameMatches ?? true;

  // ── Identity numbers ──────────────────────────────────────────────────────
  // Each field has { complete, masked } — use masked for display, complete for copy
  const aadhaarMasked  = val(idData?.aadharNumber?.masked  ?? idData?.aadharNumber?.complete);
  const panMasked      = val(idData?.panNumber?.masked      ?? idData?.panNumber?.complete);
  const uanMasked      = val(idData?.uanNumber?.masked      ?? idData?.uanNumber?.complete);
  const uanComplete    = val(idData?.uanNumber?.complete);
  const dlMasked       = val(idData?.drivingLicenseNumber?.masked ?? idData?.drivingLicenseNumber?.complete);

  const empId = val(idData?.employeeID ?? bankData?.employeeID ?? employeeId);

  const handleCopy = () => {
    const toCopy = uanComplete || uanMasked;
    if (!toCopy) return;
    setCopied(true);
    Alert.alert('Copied', `UAN: ${toCopy}`);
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
            {empId ? (
              <Text className="text-xs text-[#4fd1a5] font-medium mt-[2px]">ID {empId}</Text>
            ) : null}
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
          {/* ── Salary account ── */}
          <SectionLabel first>Salary account</SectionLabel>
          <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
            <DetailRow label="Bank"        value={bankName ? `${bankName}${branchName ? ` · ${branchName}` : ''}` : '—'} missing={!bankName} first />
            <DetailRow label="Account no." value={maskAccount(accountNo)} missing={!accountNo} />
            <DetailRow label="IFSC"        value={ifsc || '—'}            missing={!ifsc} />
          </View>
          {!bankNameMatch && (
            <WarningBanner message="Name on the bank account does not match your profile. Tap Report a mistake below." />
          )}

          {/* ── ID documents ── */}
          <SectionLabel>ID documents</SectionLabel>
          <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
            <DetailRow label="Aadhaar"           value={aadhaarMasked || '—'} missing={!aadhaarMasked} first />
            <DetailRow label="PAN"               value={panMasked || '—'}     missing={!panMasked} />
            <DetailRow label="Driving licence"   value={dlMasked || '—'}      missing={!dlMasked} />
          </View>

          {/* ── PF / UAN ── */}
          <SectionLabel>PF / UAN</SectionLabel>
          <View className="bg-white rounded-xl overflow-hidden shadow-sm elevation-2 shadow-black/[0.05]">
            <View className="flex-row items-center justify-between py-[14px] px-4">
              <View className="flex-1 mr-3">
                {uanMasked ? (
                  <>
                    <Text className="text-[13px] text-[#6b7385]">UAN</Text>
                    <Text className="text-[17px] font-bold text-[#1d2433] tracking-[0.5px] mt-[2px]">
                      {fmtUan(uanMasked)}
                    </Text>
                  </>
                ) : (
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[13px] text-[#6b7385]">UAN</Text>
                    <View className="flex-row items-center gap-[5px]">
                      <Ionicons name="alert-circle-outline" size={13} color="#b7791f" />
                      <Text className="text-[12px] font-medium text-[#b7791f]" numberOfLines={1}>Not entered yet</Text>
                    </View>
                  </View>
                )}
              </View>
              <Pressable
                onPress={handleCopy}
                disabled={!uanMasked}
                className={`flex-row items-center gap-[6px] rounded-lg border-[1.5px] border-[#1f6b3a] px-3 py-[7px] ${copied ? 'bg-[#1f6b3a]' : 'bg-white active:bg-[#e3f1e7]'} ${!uanMasked ? 'opacity-40' : ''}`}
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
      )}
    </View>
  );
}
