import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { DayStatus } from '../../_components/month-trends/types';
import { STATUS } from '../../_components/month-trends/utils';
import { fmt, toDate, type DayDetail } from './utils';

const ITEM_W = 54, GAP = 8, PAD = 16;

/** Card tint per status (same idea as the edit-punch day strip). */
const TINT: Record<DayStatus, string> = {
  absent: '#fee2e2', noout: '#fef3c7', off: '#f3f4f6', half: '#dbeafe',
  present: '#dcfce7', leave: '#ede9fe', holiday: '#ffedd5', nodata: '#eceef1',
};

type Props = {
  days: Record<string, DayDetail>; selected: string; onSelect: (key: string) => void;
  /** Called when scrolled near the oldest / newest loaded day. */
  onNearStart?: () => void; onNearEnd?: () => void;
};

export function DayStrip({ days, selected, onSelect, onNearStart, onNearEnd }: Props) {
  const ref = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const keys = Object.keys(days).filter(k => days[k].status !== 'off').sort();
  const label = (k?: string) => (k ? fmt(toDate(k), { month: 'short', year: 'numeric' }) : '');
  const scrollX = useRef(0);
  const prevFirst = useRef(keys[0]);
  const [leftLabel, setLeftLabel] = useState(label(selected));

  useEffect(() => {
    const i = keys.indexOf(selected);
    if (i < 0 || !width) return;
    ref.current?.scrollTo({ x: Math.max(0, i * (ITEM_W + GAP) - (width - ITEM_W) / 2), animated: true });
  }, [selected, width]); // eslint-disable-line react-hooks/exhaustive-deps

  // older days were added in front: keep the cards under the user's finger where they were
  useEffect(() => {
    const before = prevFirst.current;
    if (before && keys[0] && keys[0] < before) {
      const shift = keys.indexOf(before);
      if (shift > 0) requestAnimationFrame(() => ref.current?.scrollTo({ x: scrollX.current + shift * (ITEM_W + GAP), animated: false }));
    }
    prevFirst.current = keys[0];
  }, [keys[0]]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setLeftLabel(label(selected)); }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  // month / year of the left-most visible card, updated while scrolling
  const onScroll = (e: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    scrollX.current = contentOffset.x;
    if (contentOffset.x <= contentSize.width * 0.2) onNearStart?.();
    if (contentOffset.x + layoutMeasurement.width >= contentSize.width - 150) onNearEnd?.();
    const i = Math.min(keys.length - 1, Math.max(0, Math.floor(contentOffset.x / (ITEM_W + GAP))));
    const next = label(keys[i]);
    if (next && next !== leftLabel) setLeftLabel(next);
  };

  return (
    <View>
      <View className="flex-row items-center justify-center mt-3.5">
        <Text className="text-[11px] font-bold tracking-widest uppercase text-gray-500">Select date</Text>
        <View className="absolute right-0 bg-[#dcefe3] px-2.5 py-1 rounded-full">
          <Text className="text-xs font-bold text-[#1e6b3e]">{leftLabel}</Text>
        </View>
      </View>
      <ScrollView
        ref={ref} horizontal showsHorizontalScrollIndicator={false}
        onLayout={e => setWidth(e.nativeEvent.layout.width)}
        onScroll={onScroll} scrollEventThrottle={50}
        // a short list can't be scrolled, so no scroll event would ever load other months
        onContentSizeChange={w => { if (width && w < width * 2) { onNearStart?.(); onNearEnd?.(); } }}
        contentContainerStyle={{ gap: GAP, paddingVertical: 12, paddingHorizontal: PAD }}
        style={{ marginHorizontal: -16 }}
      >
        {keys.map(k => {
          const d = toDate(k), st = STATUS[days[k].status], on = k === selected;
          return (
            <Pressable
              key={k} onPress={() => onSelect(k)}
              accessibilityLabel={`${fmt(d, { weekday: 'long' })} ${d.getDate()}, ${st.label}`}
              className="h-[66px] rounded-[14px] items-center justify-center"
              style={{ width: ITEM_W, backgroundColor: on ? '#1e6b3e' : TINT[days[k].status], elevation: on ? 4 : 0 }}
            >
              <Text className="text-xs" style={{ color: on ? '#cfe6d8' : '#66716b' }}>{fmt(d, { weekday: 'short' })}</Text>
              <Text className="text-xl font-bold" style={{ color: on ? '#fff' : '#17211c' }}>{d.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
