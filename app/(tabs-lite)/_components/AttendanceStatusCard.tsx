import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';
import { Text, TouchableOpacity, View } from 'react-native';

type Props = {
  shiftEnd?:    string;
  isPunching?:  boolean;
  onPunchOut?:  () => void;
};

type DayStatus = {
  date: string;
  isHoliday?: boolean; isWeekOff?: boolean; onLeave?: boolean; leaveType?: string | null;
  onHalfDayLeave?: boolean; firstHalfLeaveType?: string | null; secondHalfLeaveType?: string | null;
  hoursWorked?: number; firstIn?: any; lastOut?: any;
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
const punchPlace = (p: any): string => p?.readerSerialNumber || p?.location || p?.siteName || '';

function toTodayDate(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d;
}

const fmtMins = (mins: number) => `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;

/** Dashed vertical connector */
function DashedLine() {
  return (
    <View style={{ width: 2, height: 32, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <View key={i} style={{ width: 1.5, height: 4, borderRadius: 1, backgroundColor: '#d1d5db' }} />
      ))}
    </View>
  );
}

const PILL: Record<string, { label: string; bg: string; fg: string }> = {
  notStarted: { label: 'Not started', bg: '#dcfce7', fg: '#15803d' },
  onShift:    { label: 'On shift',    bg: '#dcfce7', fg: '#15803d' },
  completed:  { label: 'Completed',   bg: '#e5e7eb', fg: '#374151' },
  holiday:    { label: 'Holiday',     bg: '#fef3c7', fg: '#b45309' },
  weekOff:    { label: 'Week off',    bg: '#e5e7eb', fg: '#374151' },
  leave:      { label: 'On leave',    bg: '#dbeafe', fg: '#1d4ed8' },
};

export function AttendanceStatusCard({
  shiftEnd,
  isPunching = false,
  onPunchOut,
}: Props) {
  const router = useRouter();
  const employeeID = useSelector((s: RootState) => s.role.employeeId) ?? '';
  const [status, setStatus] = useState<DayStatus | null>(null);
  const [now, setNow] = useState(Date.now());

  const today = todayKey();
  useGetRequest<DayStatus[]>({
    url: 'dayStatus',
    method: 'POST',
    data: { employeeID, fromDate: today, toDate: today },
    enabled: !!employeeID,
    onSuccess: (rows) => setStatus((Array.isArray(rows) ? rows : []).find(r => r?.date?.slice(0, 10) === today) ?? null),
    onError: () => setStatus(null),
  });

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const punchInTime = punchTime(status?.firstIn);
  const outRaw = punchTime(status?.lastOut);
  const punchOutTime = outRaw && outRaw !== punchInTime ? outRaw : '';
  const area = punchPlace(status?.firstIn);
  const outArea = punchPlace(status?.lastOut);

  let mins = 0;
  if (typeof status?.hoursWorked === 'number' && status.hoursWorked > 0) mins = Math.round(status.hoursWorked * 60);
  else if (punchInTime && !punchOutTime) mins = Math.max(0, Math.floor((now - toTodayDate(punchInTime).getTime()) / 60_000));
  const worked = fmtMins(mins);

  let progress = 0;
  if (punchInTime && shiftEnd) {
    const total = (toTodayDate(shiftEnd).getTime() - toTodayDate(punchInTime).getTime()) / 60_000;
    progress = total > 0 ? Math.min(100, (mins / total) * 100) : 0;
  }

  const state = status?.isHoliday ? 'holiday' : status?.isWeekOff ? 'weekOff' : status?.onLeave ? 'leave'
    : punchOutTime ? 'completed' : punchInTime ? 'onShift' : 'notStarted';
  const pill = PILL[state];
  const note = status?.onHalfDayLeave
    ? `Half-day leave${status.firstHalfLeaveType || status.secondHalfLeaveType ? ` (${status.firstHalfLeaveType || status.secondHalfLeaveType})` : ''}`
    : state === 'leave' && status?.leaveType ? `On leave (${status.leaveType})` : '';
  const canPunchOut = !!punchInTime && !punchOutTime;

  return (
    <View className="mx-4 mb-4 bg-white rounded-2xl p-4 border border-[#e5e7eb]">

      {/* ── Header: label + badge ── */}
      <View className="flex-row justify-between items-start mb-1">
        <Text className="text-xs text-[#9ca3af] font-medium">Worked so far</Text>
        <View className="rounded-full px-3 py-[3px]" style={{ backgroundColor: pill.bg }}>
          <Text className="text-[11px] font-semibold" style={{ color: pill.fg }}>{pill.label}</Text>
        </View>
      </View>

      {/* ── Big time counter ── */}
      <Text className="text-[32px] font-bold text-[#111827] tracking-[-0.5px] mb-3">
        {worked}
      </Text>
      {note ? <Text className="text-xs text-[#6b7280] -mt-2 mb-3">{note}</Text> : null}

      {/* ── Progress bar ── */}
      <View className="h-[3px] bg-[#e5e7eb] rounded-full mb-4 overflow-hidden">
        <View
          className="h-[3px] bg-[#16a34a] rounded-full"
          style={{ width: `${progress}%` }}
        />
      </View>

      {/* ── Timeline ── */}
      <View>
        {/* Punch in */}
        <View className="flex-row items-start gap-[10px]">
          <View className="items-center pt-[2px]">
            <View className={`w-[10px] h-[10px] rounded-full ${punchInTime ? 'bg-[#16a34a]' : 'border-[1.5px] border-[#9ca3af] bg-white'}`} />
            <View className="mt-[2px]">
              <DashedLine />
            </View>
          </View>

          <View className="flex-1 pb-[8px]">
            <View className="flex-row justify-between items-center">
              <Text className="text-[13px] font-semibold text-[#111827]">
                Punch in - {punchInTime || '--:--'}
              </Text>
              {punchInTime ? (
                <View className="bg-[#dcfce7] rounded-full px-2 py-[2px]">
                  <Text className="text-[10px] font-semibold text-[#15803d]">
                    Face verified
                  </Text>
                </View>
              ) : null}
            </View>
            {punchInTime && area ? (
              <Text className="text-[11px] text-[#9ca3af] mt-[3px]">
                Area: {area}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Punch out */}
        <View className="flex-row items-center gap-[10px]">
          <View className={`w-[10px] h-[10px] rounded-full ${punchOutTime ? 'bg-[#16a34a]' : 'border-[1.5px] border-[#9ca3af] bg-white'}`} />
          <Text className="text-[13px] font-medium text-[#6b7280]">
            {punchOutTime ? `Punch out - ${punchOutTime}${outArea ? ` · ${outArea}` : ''}` : shiftEnd ? `Punch out - due ${shiftEnd}` : 'Punch out'}
          </Text>
        </View>
      </View>

      {/* ── Punch out button ── */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPunchOut ?? (() => router.push('/(tabs-lite)/attendance/select-employee' as any))}
        disabled={isPunching}
        className={`mt-4 rounded-xl py-[13px] flex-row items-center justify-center gap-2 ${isPunching ? 'bg-[#374151]' : 'bg-[#1e2235]'}`}
      >
        <Ionicons
          name={isPunching ? 'hourglass-outline' : 'scan-outline'}
          size={17}
          color="#fff"
        />
        <Text className="text-[14px] font-semibold text-white tracking-[0.2px]">
          {isPunching ? 'Processing…' : canPunchOut ? 'Punch out' : 'Punch in'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
