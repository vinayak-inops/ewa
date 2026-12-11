import { Pressable, Text, View } from 'react-native';

export type DutySlot = {
  day: string;
  code: string;
  isToday?: boolean;
  isOff?: boolean;
};

type Props = {
  slots: DutySlot[];
  onViewRoster?: () => void;
};

const DEFAULT_SLOTS: DutySlot[] = [
  { day: 'Mon', code: 'N' },
  { day: 'Tue', code: 'N' },
  { day: 'Wed', code: 'N' },
  { day: 'Thu', code: 'D+N' },
  { day: 'Fri', code: 'N', isToday: true },
  { day: 'Sat', code: 'N' },
  { day: 'Sun', code: 'Off', isOff: true },
];

const CHIP_CLASS: Record<string, string> = {
  default: 'w-full h-9 rounded-[9px] bg-[#1B2350] border border-[#2C3566] items-center justify-center',
  today:   'w-full h-9 rounded-[9px] bg-[#F7B544] border border-[#F7B544] items-center justify-center',
  off:     'w-full h-9 rounded-[9px] bg-transparent border-transparent items-center justify-center',
};

const CHIP_TEXT_CLASS: Record<string, string> = {
  default: 'text-[12px] font-bold text-white',
  today:   'text-[12px] font-bold text-[#1A1405]',
  off:     'text-[12px] font-semibold text-[#8C93B8]',
};

export function SgWeekRoster({ slots = DEFAULT_SLOTS, onViewRoster }: Props) {
  return (
    <View className="bg-[#12183A] border border-[#232B55] rounded-[14px] p-[14px]">
      <View className="flex-row justify-between items-center mb-[14px]">
        <Text className="text-[15px] font-bold text-white">My duties this week</Text>
        <Pressable hitSlop={8} onPress={onViewRoster}>
          <Text className="text-[13px] font-semibold text-[#F7B544]">Full roster</Text>
        </Pressable>
      </View>

      <View className="flex-row gap-[6px]">
        {slots.map((slot) => {
          const key = slot.isToday ? 'today' : slot.isOff ? 'off' : 'default';
          return (
            <View key={slot.day} className="flex-1 items-center gap-[6px]">
              <Text className={`text-[11px] ${slot.isToday ? 'text-[#F7B544] font-semibold' : 'text-[#8C93B8]'}`}>
                {slot.day}
              </Text>
              <View className={CHIP_CLASS[key]}>
                <Text className={CHIP_TEXT_CLASS[key]}>{slot.code}</Text>
              </View>
            </View>
          );
        })}
      </View>

      <Text className="text-[11px] text-[#8C93B8] mt-3">D = day · N = night · D+N double duty (overtime)</Text>
    </View>
  );
}
