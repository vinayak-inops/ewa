import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';
import { DUMMY_PROFILE } from '../_dummyProfile';

function val(v: unknown): string {
  if (v === undefined || v === null || v === '') return '—';
  return String(v);
}

function fmtDateLong(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function makeQrHtml(payload: string): string {
  const escaped = JSON.stringify(payload);
  return `<!DOCTYPE html><html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"/>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;background:transparent;display:flex;align-items:center;justify-content:center}
#qr canvas,#qr img{width:100%!important;height:auto!important;display:block}
</style>
</head>
<body>
<div id="qr"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<script>
new QRCode(document.getElementById('qr'),{
  text:${escaped},
  width:192,height:192,
  colorDark:'#1d2433',colorLight:'#ffffff',
  correctLevel:QRCode.CorrectLevel.M
});
</script>
</body></html>`;
}

export default function GateIdScreen() {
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

  const initials  = fullName.trim().slice(0, 1).toUpperCase();
  const empId     = val(profile?.employeeID ?? employeeId);
  const role      = val(profile?.workSkill?.workSkillTitle);
  const dept      = val(profile?.deployment?.department?.departmentName);
  const blood     = val(profile?.bloodGroup);
  const location  = val(profile?.deployment?.location?.locationName);
  const workOrder = val(profile?.workOrderNumber ?? profile?.contractNumber);
  const validTill = fmtDateLong(profile?.contractTo);
  const org       = val(tenantCode);

  const issuedAt = useMemo(() => new Date(), []);
  const nonce    = useMemo(() => Math.random().toString(36).slice(2, 10).toUpperCase(), []);

  const qrPayload = JSON.stringify({
    id:  empId,
    wo:  workOrder,
    exp: profile?.contractTo ?? '',
    ts:  issuedAt.toISOString(),
    n:   nonce,
  });

  const refreshedText = `Generated ${issuedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  return (
    <View className="flex-1 bg-[#f1f3f6]">
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Header ── */}
      <SafeAreaView edges={['top']} className="bg-[#0f1c2d]">
        <View className="pt-[10px] pb-[14px] px-4 flex-row items-center gap-3">
          <Pressable onPress={() => router.navigate('/(tabs-lite)/profile' as any)} hitSlop={8} className="p-1">
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-base font-semibold text-white">Gate ID card</Text>
            <Text className="text-xs text-white/75 mt-[2px]">Show this at the gate</Text>
          </View>
          <View className="flex-row gap-[6px]">
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)} className="p-1">
              <Ionicons name="notifications-outline" size={18} color="#fff" />
            </Pressable>
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/settings' as any)} className="p-1">
              <Ionicons name="settings-outline" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Card ── */}
        <View className="bg-white rounded-[14px] overflow-hidden shadow-sm elevation-3 shadow-black/[0.06]">

          {/* Green top bar */}
          <View className="bg-[#1f6b3a] py-[10px] px-[14px] flex-row justify-between items-center">
            <Text className="text-xs font-bold text-white tracking-[0.3px]">
              {org !== '—' ? org.toUpperCase() : 'CONTRACT WORKER'}
            </Text>
            <Text className="text-xs text-white/90">{location !== '—' ? location : ''}</Text>
          </View>

          <View className="p-4">
            {/* Person row */}
            <View className="flex-row gap-[14px] items-center pb-4 border-b border-[#e3e6eb]">
              <View className="w-14 h-14 rounded-[10px] bg-[#e3f1e7] items-center justify-center shrink-0">
                <Text className="text-[24px] font-bold text-[#1f6b3a]">{initials}</Text>
              </View>
              <View className="flex-1">
                <Text className="text-[18px] font-bold text-[#1d2433]">{fullName}</Text>
                <Text className="text-[13px] text-[#5b6475] leading-5 mt-[2px]">
                  ID {empId}{role !== '—' ? ` · ${role}` : ''}{'\n'}
                  {dept !== '—' ? dept : ''}
                </Text>
                {blood !== '—' && (
                  <Text className="text-[13px] text-[#2f9e5b] font-medium mt-[1px]">
                    Blood group {blood}
                  </Text>
                )}
              </View>
            </View>

            {/* QR Code */}
            <View className="mt-[18px] mb-[14px] self-center w-[220px] h-[220px] border-2 border-[#b9bfca] border-dashed rounded-xl overflow-hidden p-[14px]">
              <WebView
                source={{ html: makeQrHtml(qrPayload), baseUrl: 'https://localhost' }}
                className="flex-1 bg-transparent"
                scrollEnabled={false}
                originWhitelist={['*']}
                javaScriptEnabled
                mixedContentMode="always"
              />
            </View>

            {/* Validity */}
            <Text className="text-center text-[13px] text-[#5b6475]">
              Valid till <Text className="text-[#1d2433] font-semibold">{validTill}</Text>
              {workOrder !== '—' ? ` · Work order ${workOrder}` : ''}
            </Text>

            <Text className="text-center text-[11px] text-[#5b6475] mt-[6px]">
              {refreshedText}
            </Text>
          </View>
        </View>

        {/* ── Hint ── */}
        <Text className="text-xs text-[#5b6475] leading-[18px] mt-[14px] px-[2px]">
          Turn up your screen brightness for faster scanning. The QR code refreshes every time you open this page.
        </Text>
      </ScrollView>
    </View>
  );
}
