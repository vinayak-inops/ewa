import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

type Props = {
  punchInTime:  string;
  shiftEnd:     string;
  area:         string;
  isOnShift:    boolean;
  isPunching?:  boolean;
  onPunchOut?:  () => void;
};

function toTodayDate(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d;
}

function computeWorked(punchInTime: string) {
  const mins = Math.max(0, Math.floor((Date.now() - toTodayDate(punchInTime).getTime()) / 60_000));
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
}

function computeProgress(punchInTime: string, shiftEnd: string): number {
  const start = toTodayDate(punchInTime).getTime();
  const end   = toTodayDate(shiftEnd).getTime();
  if (end <= start) return 0;
  return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100));
}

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

export function AttendanceStatusCard({
  punchInTime,
  shiftEnd,
  area,
  isOnShift,
  isPunching = false,
  onPunchOut,
}: Props) {
  const router = useRouter();

  const [worked,   setWorked]   = useState(() => computeWorked(punchInTime));
  const [progress, setProgress] = useState(() => computeProgress(punchInTime, shiftEnd));

  useEffect(() => {
    const id = setInterval(() => {
      setWorked(computeWorked(punchInTime));
      setProgress(computeProgress(punchInTime, shiftEnd));
    }, 30_000);
    return () => clearInterval(id);
  }, [punchInTime, shiftEnd]);

  return (
    <View className="mx-4 mb-4 bg-white rounded-2xl p-4 border border-[#e5e7eb]">

      {/* ── Header: label + badge ── */}
      <View className="flex-row justify-between items-start mb-1">
        <Text className="text-xs text-[#9ca3af] font-medium">Worked so far</Text>
        {isOnShift && (
          <View className="bg-[#dcfce7] rounded-full px-3 py-[3px]">
            <Text className="text-[11px] font-semibold text-[#15803d]">On shift</Text>
          </View>
        )}
      </View>

      {/* ── Big time counter ── */}
      <Text className="text-[32px] font-bold text-[#111827] tracking-[-0.5px] mb-3">
        {worked}
      </Text>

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
            <View className="w-[10px] h-[10px] rounded-full bg-[#16a34a]" />
            <View className="mt-[2px]">
              <DashedLine />
            </View>
          </View>

          <View className="flex-1 pb-[8px]">
            <View className="flex-row justify-between items-center">
              <Text className="text-[13px] font-semibold text-[#111827]">
                Punch in - {punchInTime}
              </Text>
              <View className="bg-[#dcfce7] rounded-full px-2 py-[2px]">
                <Text className="text-[10px] font-semibold text-[#15803d]">
                  Face verified
                </Text>
              </View>
            </View>
            <Text className="text-[11px] text-[#9ca3af] mt-[3px]">
              Area: {area}
            </Text>
          </View>
        </View>

        {/* Punch out */}
        <View className="flex-row items-center gap-[10px]">
          <View className="w-[10px] h-[10px] rounded-full border-[1.5px] border-[#9ca3af] bg-white" />
          <Text className="text-[13px] font-medium text-[#6b7280]">
            Punch out - due {shiftEnd}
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
          {isPunching ? 'Processing…' : 'Punch out'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
