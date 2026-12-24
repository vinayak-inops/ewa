import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { getApiBaseUrl } from '@/constants/api';
import { authedFetch } from '@/hooks/api/authed-fetch';
import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

import { useEmployeeProfile } from './useEmployeeProfile';

type DayStatus = { date: string; firstIn?: any; lastOut?: any };

const hhmm = (iso: string) => {
  if (!iso) return '';
  if (/^\d{1,2}:\d{2}/.test(iso)) return iso.slice(0, 5).padStart(5, '0');
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false });
};
const punchTime = (p: any) => (p ? hhmm(p.transactionTime || p.punchedTime || p.time || p.punchTime || '') : '');
const pad = (n: number) => String(n).padStart(2, '0');

/** Today's punch status (attendance/dayStatus) + a button that opens Face punch for the selected employee. */
export function PunchBar({ inset = true }: { inset?: boolean }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? '';
  const { employeeId, name } = useEmployeeProfile();
  const [status, setStatus] = useState<DayStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const now = new Date();
  const key = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const today = `Today · ${now.toLocaleString('en', { weekday: 'short' })} ${now.getDate()} ${now.toLocaleString('en', { month: 'short' })}`;

  const { refetch } = useGetRequest<DayStatus[]>({
    url: 'dayStatus',
    method: 'POST',
    data: { employeeID: employeeId, fromDate: key, toDate: key },
    enabled: !!employeeId,
    onSuccess: (rows) => setStatus((Array.isArray(rows) ? rows : []).find(r => r?.date?.slice(0, 10) === key) ?? null),
    onError: () => setStatus(null),
  });

  const inT = punchTime(status?.firstIn);
  const outRaw = punchTime(status?.lastOut);
  const outT = outRaw && outRaw !== inT ? outRaw : '';
  const text = outT ? `Worked ${inT} – ${outT}` : inT ? `Punched in at ${inT}` : 'Not punched in yet';
  const isOut = !!inT && !outT;

  const onPress = async () => {
    if (busy || !employeeId) return;
    setBusy(true);
    setError('');
    try {
      // Same check the employee picker does: enrolled face → Face punch, otherwise register first.
      const res = await authedFetch(`${getApiBaseUrl()}/api/query/employeeDetails/enrolledPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ tenantCode, organizationCode: tenantCode, employeeID: employeeId }),
      });
      if (!res.ok) throw new Error(`Server ${res.status}`);
      const json = (await res.json()) as { hasEnrolledPhoto?: boolean };
      router.push({
        pathname: (json.hasEnrolledPhoto
          ? '/(tabs-lite)/attendance/face-punch'
          : '/(tabs-lite)/attendance/register-face') as any,
        params: { employeeId, employeeName: name, tenantCode, organizationCode: tenantCode },
      });
      refetch?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open face punch');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      className="flex-row items-center justify-between bg-white px-4 pt-3"
      style={{ paddingBottom: inset ? Math.max(12, insets.bottom) : 12, elevation: 8 }}
    >
      <View className="flex-1 mr-3">
        <View className="flex-row items-center" style={{ gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: inT ? '#1e7a4a' : '#e8892b' }} />
          <Text className="text-xs text-gray-500">{today}</Text>
        </View>
        <Text className="text-sm font-bold text-gray-900">{text}</Text>
        {error ? <Text className="text-xs text-[#b3262d] mt-0.5" numberOfLines={1}>{error}</Text> : null}
      </View>
      <Pressable
        onPress={onPress}
        disabled={busy}
        className={`flex-row items-center min-h-12 px-5 rounded-2xl ${isOut ? 'bg-[#b3262d]' : 'bg-[#1e6b3e]'}`}
        style={{ gap: 8, opacity: busy ? 0.7 : 1 }}
      >
        {busy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="power" size={18} color="#fff" />}
        <Text className="font-bold text-white">{isOut ? 'Punch out' : 'Punch in'}</Text>
      </Pressable>
    </View>
  );
}
