import { useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';

import { SHIFT } from './data';
import type { DayRecord } from './types';
import { dur, sum, worked } from './utils';

const SLOT = 20;               // width of one day
const BAR = 10;                // bar width inside a slot
const AXIS_W = 34;             // fixed y-axis column
const T = 24, B = 150, H = 190; // plot top / bottom / total height
const FILL = { absent: '#eab4b5', noout: '#e8892b' } as const;

export function TrendCard({ days, monthLabel }: { days: DayRecord[]; monthLabel: string }) {
  const scroller = useRef<ScrollView>(null);
  const top = Math.max(SHIFT.hours * 60, ...days.map(worked));
  const y = (m: number) => B - (m / top) * (B - T);
  const W = days.length * SLOT + 8;
  const mid = (i: number) => 4 + (i + 0.5) * SLOT;

  const best = days.reduce((b, d, i) => (worked(d) > b.m ? { i, m: worked(d) } : b), { i: 0, m: 0 });
  const total = dur(sum(days, worked));
  const shiftY = y(SHIFT.hours * 60);
  const grid = [0, 4, 8];

  return (
    <View className="bg-white rounded-2xl p-4">
      <View className="flex-row justify-between items-center">
        <Text className="text-[15px] font-bold text-gray-900">Working hours trend</Text>
        <View className="bg-[#f4f6f5] px-2.5 py-1 rounded-full">
          <Text className="text-xs font-bold text-gray-900">{total} total</Text>
        </View>
      </View>
      <Text className="text-xs text-gray-500">Hours worked each day vs the shift · scroll for the whole month</Text>

      <View className="flex-row my-2.5" accessible accessibilityLabel={`Bar chart of hours worked each day: ${total} in total, best day ${dur(best.m)}`}>
        {/* fixed y-axis */}
        <Svg width={AXIS_W} height={H}>
          {grid.map(h => (
            <SvgText key={h} x={AXIS_W - 6} y={y(h * 60) + 3} textAnchor="end" fontSize={10} fill="#66716b">{h ? `${h}h` : '0'}</SvgText>
          ))}
        </Svg>

        {/* scrollable bars, opens on the latest days */}
        <ScrollView
          ref={scroller} horizontal showsHorizontalScrollIndicator
          onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}
        >
          <Svg width={W} height={H}>
            {days.map((d, i) => d.status === 'off' && (
              <Rect key={`b${i}`} x={4 + i * SLOT} y={T} width={SLOT} height={B - T} fill="#f1f3f1" />
            ))}
            {grid.map(h => <Line key={h} x1={0} x2={W} y1={y(h * 60)} y2={y(h * 60)} stroke="#e3e7e3" />)}
            <Line x1={0} x2={W} y1={shiftY} y2={shiftY} stroke="#5f7268" strokeWidth={1.3} strokeDasharray="3 3" />

            {days.map((d, i) => {
              if (d.status === 'off') return null;
              const w = worked(d);
              const h = w ? B - y(w) : 3; // days without hours get a small stub
              const fill = w ? '#1e6b3e' : FILL[d.status as keyof typeof FILL] ?? '#b4bdb8';
              return <Rect key={i} x={mid(i) - BAR / 2} y={B - h} width={BAR} height={h} rx={w ? 2 : 1} fill={fill} />;
            })}

            {best.m > 0 && (
              <SvgText x={mid(best.i)} y={y(best.m) - 6} textAnchor="middle" fontSize={10} fontWeight="700" fill="#17211c">
                {dur(best.m)}
              </SvgText>
            )}

            {days.map((_, i) => (
              <G key={`t${i}`}>
                <SvgText x={mid(i)} y={B + 15} textAnchor="middle" fontSize={10} fill="#66716b">{i + 1}</SvgText>
                {i === 0 && (
                  <SvgText x={mid(i)} y={B + 28} textAnchor="middle" fontSize={10} fontWeight="700" fill="#17211c">{monthLabel}</SvgText>
                )}
              </G>
            ))}
          </Svg>
        </ScrollView>
      </View>

      <View className="flex-row flex-wrap" style={{ gap: 6 }}>
        {([['#1e6b3e', 'Worked'], [FILL.noout, 'No out-punch'], [FILL.absent, 'Absent']] as const).map(([c, t]) => (
          <View key={t} className="flex-row items-center mr-3" style={{ gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: c }} />
            <Text className="text-xs text-gray-500">{t}</Text>
          </View>
        ))}
        <View className="flex-row items-center" style={{ gap: 6 }}>
          <View style={{ width: 14, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: '#5f7268' }} />
          <Text className="text-xs text-gray-500">Shift {SHIFT.hours}h</Text>
        </View>
      </View>
    </View>
  );
}
