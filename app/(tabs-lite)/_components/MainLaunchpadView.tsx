import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GateStatusCard } from '../components/GateStatusCard';
import { LaunchpadHeader } from '../components/LaunchpadHeader';
import { OffersSection } from '../components/OffersSection';
import { TodaySection } from '../components/TodaySection';
import { AttendanceStatusCard } from './AttendanceStatusCard';
import { GatePassButton } from './GatePassButton';
import { MedicalAlert } from './MedicalAlert';
import { ShortcutsSection } from './ShortcutsSection';

const GATE_STATUS   = 'CLEARED\nTO WORK';
const GATE_SUBTITLE = 'You can come to work tomorrow';
const SHIFT_INFO    = 'B Shift · 14:00–22:00 · Gate 3 · Plant 2 — Hosur';
const MED_DAYS_LEFT = 9;

export function MainLaunchpadView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-[#f8fafc]">
      <LaunchpadHeader />

      <GateStatusCard
        status={GATE_STATUS}
        subtitle={GATE_SUBTITLE}
        shiftInfo={SHIFT_INFO}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 20 }}
        showsVerticalScrollIndicator={false}
      >
        <GatePassButton />

        <MedicalAlert
          message={`Medical fitness expires in ${MED_DAYS_LEFT} days`}
          sub="Book the camp on 29 Aug or you'll be stopped at the gate from 3 Sep."
        />

        <AttendanceStatusCard
          punchInTime="13:52"
          shiftEnd="22:00"
          area="Gate 3 · Plant 2"
          isOnShift
        />

        <TodaySection />

        <ShortcutsSection />

        <OffersSection
          onEwaPress={() => router.push('/(tabs-lite)/ewa' as any)}
          onPfPress={() => {}}
        />
      </ScrollView>
    </View>
  );
}
