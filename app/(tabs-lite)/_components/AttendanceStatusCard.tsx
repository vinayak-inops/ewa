import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
  d.setHours(h, m, 0, 0);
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

/** Dashed vertical connector — simulated with small Views since RN dashed borders are unreliable */
function DashedLine({ height }: { height: number }) {
  const dashH = 4, gap = 3;
  const count = Math.floor(height / (dashH + gap));
  return (
    <View style={{ width: 2, height, alignItems: 'center', gap }}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ width: 1.5, height: dashH, backgroundColor: '#c7cbd1' }} />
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
    <View
      className="mx-4 mb-4 bg-white rounded-xl p-4"
      style={{ borderWidth: 1, borderColor: '#e5e7eb' }}
    >
      {/* ── Header ── */}
      <View className="flex-row justify-between items-start">
        <View>
          <Text style={{ fontSize: 12, color: '#9ca3af' }}>Worked so far</Text>
          <Text style={{ fontSize: 26, fontWeight: '700', color: '#111827', letterSpacing: -0.5, marginTop: 2 }}>
            {worked}
          </Text>
        </View>
        {isOnShift && (
          <View style={{ backgroundColor: '#dcfce7', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ fontSize: 11, fontWeight: '600', color: '#15803d' }}>On shift</Text>
          </View>
        )}
      </View>

      {/* ── Progress bar ── */}
      <View style={{ height: 4, backgroundColor: '#e5e7eb', borderRadius: 999, marginTop: 12, marginBottom: 16, overflow: 'hidden' }}>
        <View style={{ height: 4, width: `${progress}%` as any, backgroundColor: '#16a34a', borderRadius: 999 }} />
      </View>

      {/* ── Timeline ── */}
      <View>
        {/* Punch in row */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          {/* Left column: dot + connector */}
          <View style={{ alignItems: 'center', paddingTop: 3 }}>
            <View style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: '#16a34a' }} />
            <View style={{ marginTop: 3 }}>
              <DashedLine height={28} />
            </View>
          </View>

          {/* Right column: text */}
          <View style={{ flex: 1, paddingBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: '#111827' }}>
                Punch in · {punchInTime}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: '#15803d' }}>
                Face verified
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: '#9ca3af', marginTop: 3 }}>Area: {area}</Text>
          </View>
        </View>

        {/* Punch out row */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          {/* Pending dot (hollow ring) */}
          <View style={{ paddingTop: 3 }}>
            <View style={{
              width: 11, height: 11, borderRadius: 999,
              borderWidth: 1.5, borderColor: '#9ca3af', backgroundColor: '#fff',
            }} />
          </View>
          <Text style={{ fontSize: 13, fontWeight: '600', color: '#6b7280' }}>
            Punch out · due {shiftEnd}
          </Text>
        </View>
      </View>

      {/* ── Punch out button ── */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPunchOut ?? (() => router.push('/(tabs-lite)/attendance/face-punch' as any))}
        disabled={isPunching}
        style={{
          marginTop: 14,
          backgroundColor: isPunching ? '#374151' : '#1e2235',
          borderRadius: 8,
          paddingVertical: 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        <Ionicons
          name={isPunching ? 'hourglass-outline' : 'scan-outline'}
          size={16}
          color="#fff"
        />
        <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>
          {isPunching ? 'Processing…' : 'Punch out'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
