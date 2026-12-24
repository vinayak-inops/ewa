import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SelectEmployee } from '../select-employee';
import { FacePunch } from './_components/FacePunch';
import { PunchArea } from './_components/PunchArea';
import { TodayCard } from './_components/TodayCard';
import { useFacePunch } from './_hooks/useFacePunch';

export default function FacePunchScreen() {
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>();
  // Same flow as the application forms: choose the employee first (one employee opens automatically).
  if (!employeeId) return <SelectEmployee faceCheck subtitle="Punch for a team member" />;
  return <FacePunchContent />;
}

function FacePunchContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    shiftName?: string; shiftStart?: string; shiftEnd?: string;
    gateName?: string;  plantName?: string;
    employeeId?: string; employeeName?: string; tenantCode?: string; organizationCode?: string;
  }>();

  const shiftName  = params.shiftName  ?? 'B Shift';
  const shiftStart = params.shiftStart ?? '14:00';
  const shiftEnd   = params.shiftEnd   ?? '22:00';
  const gateName   = params.gateName   ?? 'Gate 3';
  const plantName  = params.plantName  ?? 'Plant 2';

  const {
    firstPunch, lastPunch, dayState, dayNote, workedDisplay, progressPct,
    punchDirection, areas, selectedAreaId, selectedArea,
    setSelectedAreaId, gpsAccuracy, isLocatingGps, handleRefreshGps,
    nearestName, locationError, currentCoords,
  } = useFacePunch({
    employeeId: params.employeeId, tenantCode: params.tenantCode, organizationCode: params.organizationCode,
    shiftStart, shiftEnd, gateName, plantName });

  const goToHistory = () => router.push({
    pathname: '/(tabs-lite)/attendance/face-punch/punch-history' as any,
    params: { shiftName, shiftStart, shiftEnd, employeeId: params.employeeId },
  });

  return (
    <View className="flex-1 bg-[#f5f6fa]">
      <StatusBar barStyle="light-content" backgroundColor="#1f2433" />

      {/* Header */}
      <View
        className="bg-[#1f2433] px-4 pb-3.5 flex-row items-center gap-3.5"
        style={{ paddingTop: insets.top + 14 }}
      >
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-7 h-7 items-center justify-center">
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </Pressable>
        <View className="flex-1">
          <Text className="text-white text-[17px] font-bold" numberOfLines={1}>Face authentication</Text>
          <Text className="text-[#c7cbd6] text-xs mt-0.5" numberOfLines={1}>
            {params.employeeName ? `${params.employeeName} (${params.employeeId}) · ` : ''}
            {shiftName} · {shiftStart}–{shiftEnd}
          </Text>
        </View>
        <View className="flex-row items-center gap-3.5">
          <Pressable onPress={() => router.push('/(tabs-lite)/notifications' as any)} hitSlop={8}>
            <Ionicons name="notifications-outline" size={20} color="#fff" />
          </Pressable>
          <Pressable onPress={() => router.push('/(tabs-lite)/settings' as any)} hitSlop={8}>
            <Ionicons name="settings-outline" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>

      {/* Scroll */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
      >
        <TodayCard
          firstPunch={firstPunch}
          lastPunch={lastPunch}
          dayState={dayState}
          dayNote={dayNote}
          workedDisplay={workedDisplay}
          progressPct={progressPct}
          shiftEnd={shiftEnd}
          onFullHistory={goToHistory}
        />

        <PunchArea
          areas={areas}
          selectedAreaId={selectedAreaId}
          onSelectArea={setSelectedAreaId}
          plantName={plantName}
          nearestName={nearestName}
          gpsAccuracy={gpsAccuracy}
          locationError={locationError}
          locationReady={currentCoords !== null}
          isLocatingGps={isLocatingGps}
          onRefreshGps={handleRefreshGps}
        />
      </ScrollView>

      {/* Footer */}
      <View
        className="bg-white border-t border-gray-200 pt-2.5 px-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        {selectedArea ? <>
        <FacePunch
          areaName={selectedArea.name}
          employeeId={params.employeeId}
          tenantCode={params.tenantCode}
          organizationCode={params.organizationCode}
          currentCoords={currentCoords}
          punchDirection={punchDirection}
          firstPunchTime={firstPunch?.time}
        />
        <Text className="text-center text-xs text-gray-500 mt-2">
          Punching <Text className="text-gray-900 font-semibold">{punchDirection.toUpperCase()}</Text>
          {selectedArea ? ` at ${selectedArea.name}` : ' — select an area above'}
        </Text>
        </> : (
          <Text className="text-center text-xs text-gray-500 py-3">
            {currentCoords ? 'Select an in-range punch area to continue.' : 'Get your current location to continue.'}
          </Text>
        )}
      </View>
    </View>
  );
}
