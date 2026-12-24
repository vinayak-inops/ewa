import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { SHIFT, type Punch } from './utils';

type Props = { punches: Punch[] };

const MOVEMENT: Record<string, string> = { P: 'Presence', O: 'Out duty', W: 'Work from home' };

function punchedAt(p: Punch) {
  if (!p.punchedTime) return p.time ?? '—';
  const d = new Date(p.punchedTime);
  if (isNaN(d.getTime())) return p.punchedTime;
  return `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })} ${d.getFullYear()}, ${p.time ?? ''}`;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-1/2 mb-2.5">
      <Text className="text-[11px] text-gray-500">{label}</Text>
      <Text className="text-[13px] font-bold text-gray-900" numberOfLines={1}>{value}</Text>
    </View>
  );
}

function Row({ p, first, open, onToggle }: {
  p: Punch; first: boolean; open: boolean; onToggle: () => void;
}) {
  const isIn = p.type === 'in';
  return (
    <View className={first ? '' : 'border-t border-gray-200'}>
      <Pressable onPress={onToggle} accessibilityState={{ expanded: open }} className="flex-row items-center py-3.5" style={{ gap: 12 }}>
        <View className={`w-9 h-9 rounded-[10px] items-center justify-center ${p.time ? (isIn ? 'bg-[#e9f4ec]' : 'bg-[#eef0f6]') : 'bg-red-50'}`}>
          <Ionicons name={isIn ? 'log-in-outline' : 'log-out-outline'} size={18} color={p.time ? (isIn ? '#1e6b3e' : '#14213a') : '#c53030'} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-bold text-gray-900">Punch {p.type}</Text>
          <Text className="text-xs text-gray-500" numberOfLines={1}>
            {p.time ? (p.reader ? `Reader ${p.reader}` : 'No reader info') : 'No punch recorded'}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-base font-bold" style={{ color: p.time ? '#17211c' : '#b3262d' }}>{p.time ?? 'Missing'}</Text>
          {!p.time ? (
            <View className="mt-0.5 px-2 py-0.5 rounded-md bg-[#e3f2e8]"><Text className="text-[11px] font-bold text-[#1e6b3e]">Shift end {SHIFT.end}</Text></View>
          ) : null}
        </View>
        <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={18} color="#a3ada7" />
      </Pressable>

      {open && (
        <View className="bg-[#f7f8f6] rounded-xl px-3.5 pt-3 pb-1 mb-3">
          {p.time ? (
            <View className="flex-row flex-wrap">
              <Detail label="Type" value={isIn ? 'Punch in' : 'Punch out'} />
              <Detail label="Time" value={p.time} />
              <Detail label="Punched at" value={punchedAt(p)} />
              <Detail label="Movement" value={MOVEMENT[p.typeOfMovement ?? 'P'] ?? p.typeOfMovement ?? 'Presence'} />
              <Detail label="Reader" value={p.reader ?? 'No reader info'} />
            </View>
          ) : (
            <Text className="text-xs text-gray-500">
              This punch was not recorded (shift ends {SHIFT.end}).
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

export function PunchList({ punches }: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <>
      <View className="flex-row justify-between items-baseline mt-[18px] mb-2">
        <Text className="text-xs font-bold tracking-widest uppercase text-gray-500">Punches</Text>
        {punches.length > 0 && <Text className="text-xs text-gray-500">Tap a punch for details</Text>}
      </View>
      <View className="bg-white rounded-2xl px-3.5">
        {punches.length ? punches.map((p, i) => (
          <Row
            key={i} p={p} first={i === 0}
            open={openIndex === i}
            onToggle={() => setOpenIndex(o => (o === i ? null : i))}
          />
        )) : (
          <Text className="text-xs text-gray-500 text-center py-6">No punches recorded on this day</Text>
        )}
      </View>
    </>
  );
}
