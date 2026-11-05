import { Pressable, StyleSheet, Text, View } from 'react-native';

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

export function SgWeekRoster({ slots = DEFAULT_SLOTS, onViewRoster }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>My duties this week</Text>
        <Pressable hitSlop={8} onPress={onViewRoster}>
          <Text style={styles.link}>Full roster</Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {slots.map((slot) => (
          <View key={slot.day} style={styles.col}>
            <Text style={[styles.dayLabel, slot.isToday && styles.dayLabelToday]}>
              {slot.day}
            </Text>
            <View
              style={[
                styles.chip,
                slot.isToday && styles.chipToday,
                slot.isOff && styles.chipOff,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  slot.isToday && styles.chipTextToday,
                  slot.isOff && styles.chipTextOff,
                ]}
              >
                {slot.code}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.legend}>D = day · N = night · D+N double duty (overtime)</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#12183A',
    borderWidth: 1,
    borderColor: '#232B55',
    borderRadius: 14,
    padding: 14,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  link: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F7B544',
  },
  grid: {
    flexDirection: 'row',
    gap: 6,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  dayLabel: {
    fontSize: 11,
    color: '#8C93B8',
  },
  dayLabelToday: {
    color: '#F7B544',
    fontWeight: '600',
  },
  chip: {
    width: '100%',
    height: 36,
    borderRadius: 9,
    backgroundColor: '#1B2350',
    borderWidth: 1,
    borderColor: '#2C3566',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipToday: {
    backgroundColor: '#F7B544',
    borderColor: '#F7B544',
  },
  chipOff: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  chipTextToday: {
    color: '#1A1405',
  },
  chipTextOff: {
    color: '#8C93B8',
    fontWeight: '600',
  },
  legend: {
    fontSize: 11,
    color: '#8C93B8',
    marginTop: 12,
  },
});
