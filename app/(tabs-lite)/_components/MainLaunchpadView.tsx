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

const GATE_LABEL    = 'GETTING STARTED';
const GATE_STATUS   = 'WELCOME TO\nIDDION';
const GATE_SUBTITLE = 'Punch in, check your attendance and apply for leave from one place';
const SHIFT_INFO    = 'Tap Today for day details · Use Apply for leave & requests';
const MED_DAYS_LEFT = 9;

export function MainLaunchpadView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-[#f8fafc]">
      <LaunchpadHeader />

      <GateStatusCard
        label={GATE_LABEL}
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

        <AttendanceStatusCard />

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
