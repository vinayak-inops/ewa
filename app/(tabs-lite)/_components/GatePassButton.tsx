import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

type DayStatus = {
  date: string;
  isHoliday?: boolean; isWeekOff?: boolean; onLeave?: boolean; leaveType?: string | null;
  onHalfDayLeave?: boolean; hoursWorked?: number; shiftCode?: string | null;
  firstIn?: any; lastOut?: any;
};

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const hhmm = (iso: string) => {
  if (!iso) return '';
  if (/^\d{1,2}:\d{2}/.test(iso)) return iso.slice(0, 5).padStart(5, '0');
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
};
const punchTime = (p: any) => (p ? hhmm(p.transactionTime || p.punchedTime || p.time || p.punchTime || '') : '');

/** Today's basic attendance (POST attendance/dayStatus). Tap opens Day details. */
export function GatePassButton() {
  const router = useRouter();
  const employeeID = useSelector((s: RootState) => s.role.employeeId) ?? '';
  const [status, setStatus] = useState<DayStatus | null>(null);
  const today = todayKey();

  useGetRequest<DayStatus[]>({
    url: 'dayStatus',
    method: 'POST',
    data: { employeeID, fromDate: today, toDate: today },
    enabled: !!employeeID,
    onSuccess: (rows) => setStatus((Array.isArray(rows) ? rows : []).find(r => r?.date?.slice(0, 10) === today) ?? null),
    onError: () => setStatus(null),
  });

  const inT = punchTime(status?.firstIn);
  const outRaw = punchTime(status?.lastOut);
  const outT = outRaw && outRaw !== inT ? outRaw : '';
  const mins = Math.round((status?.hoursWorked ?? 0) * 60);
  const worked = mins > 0 ? `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m` : '';

  const label = status?.isHoliday ? 'Holiday' : status?.isWeekOff ? 'Week off'
    : status?.onLeave ? `On leave${status.leaveType ? ` (${status.leaveType})` : ''}`
    : outT ? 'Completed' : inT ? 'On shift' : 'Not started';

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push({ pathname: '/(tabs-lite)/attendance/day-details' as any, params: { date: today, employeeId: employeeID } })}
      className="bg-amber-400 rounded-[14px] py-3.5 px-4 items-center justify-center mx-4 mb-5"
    >
      <View className="flex-row items-center" style={{ gap: 6 }}>
        <Text className="text-[#1c1917] text-[15px] font-bold tracking-[0.3px]">
          {worked ? `Worked ${worked} today` : 'Worked 0h 00m today'}
        </Text>
        <Ionicons name="chevron-forward" size={16} color="#1c1917" />
      </View>
    </TouchableOpacity>
  );
}
