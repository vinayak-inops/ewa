import { Text, View } from 'react-native';

export type DayStatus = 'earned' | 'rest' | 'working' | 'upcoming';

export type WeekDay = {
  day: string;
  status: DayStatus;
  isToday?: boolean;
};

type Props = {
  days: WeekDay[];
  weekRangeLabel: string;
};

const DAY_SYMBOL: Record<DayStatus, string> = {
  earned:   '✓',
  rest:     '–',
  working:  '•',
  upcoming: '',
};

const TILE_CLASS: Record<DayStatus, string> = {
  earned:   'bg-[#e6f4ec]',
  rest:     'bg-[#efebe6]',
  working:  'bg-[#f59e0b] border-2 border-[#fde3b3]',
  upcoming: 'bg-white border-[1.5px] border-[#ebe5dd]',
};

const TILE_TEXT_CLASS: Record<DayStatus, string> = {
  earned:   'text-[#2f8f5b]',
  rest:     'text-[#8a8079]',
  working:  'text-[#2b1e15]',
  upcoming: 'text-transparent',
};

const DEFAULT_WEEK: WeekDay[] = [
  { day: 'Mon', status: 'earned' },
  { day: 'Tue', status: 'earned' },
  { day: 'Wed', status: 'earned' },
  { day: 'Thu', status: 'rest' },
  { day: 'Fri', status: 'working', isToday: true },
  { day: 'Sat', status: 'upcoming' },
  { day: 'Sun', status: 'rest' },
];

export function CwWeekCard({ days = DEFAULT_WEEK, weekRangeLabel }: Props) {
  return (
    <View className="bg-white border border-[#ebe5dd] rounded-[14px] p-[14px]">
      <View className="flex-row justify-between items-baseline mb-3">
        <Text className="text-[15px] font-bold text-[#1f1a16]">This week</Text>
        <Text className="text-[12px] text-[#8a8079]">{weekRangeLabel}</Text>
      </View>

      <View className="flex-row gap-[6px]">
        {days.map((d) => (
          <View key={d.day} className="flex-1 items-center gap-1">
            <Text className={`text-[11px] ${d.isToday ? 'text-[#1f1a16] font-bold' : 'text-[#8a8079]'}`}>
              {d.day}
            </Text>
            <View className={`w-full aspect-square rounded-lg items-center justify-center ${TILE_CLASS[d.status]}`}>
              <Text className={`text-[15px] font-bold ${TILE_TEXT_CLASS[d.status]}`}>
                {DAY_SYMBOL[d.status]}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <Text className="text-[11px] text-[#8a8079] mt-[10px]">✓ wage earned · • working today · – rest day</Text>
    </View>
  );
}
