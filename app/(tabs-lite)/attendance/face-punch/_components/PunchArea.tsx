import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

export type Area = {
  id:       number;
  name:     string;
  iconName: React.ComponentProps<typeof Ionicons>['name'];
  subtitle?: string;
  distance: number | null;
  inRange:  boolean;
};

type Props = {
  areas:          Area[];
  selectedAreaId: number;
  onSelectArea:   (id: number) => void;
  plantName:      string;
  nearestName?:   string;
  gpsAccuracy:    number | null;
  locationError:  string | null;
  locationReady:  boolean;
  isLocatingGps:  boolean;
  onRefreshGps:   () => void;
};

export function PunchArea({
  areas, selectedAreaId, onSelectArea,
  plantName, nearestName, gpsAccuracy, locationError, locationReady, isLocatingGps, onRefreshGps,
}: Props) {
  return (
    <>
      {/* Section header */}
      <View className="flex-row justify-between items-center px-4 pt-3.5 pb-2">
        <Text className="text-[11px] font-bold tracking-widest text-gray-500 uppercase">
          Punch area
        </Text>
        <Text className="text-[11px] text-red-600">Allotted by admin</Text>
      </View>
      {locationError && (
        <View className="mx-4 mt-1.5 flex-row items-center gap-2">
          <Text className="flex-1 text-[11px] text-red-600">{locationError}</Text>
          <Pressable
            onPress={onRefreshGps}
            disabled={isLocatingGps}
            className="rounded-lg bg-[#1f2a5c] px-3 py-2"
          >
            <Text className="text-[11px] font-semibold text-white">
              {isLocatingGps ? 'Requesting…' : 'Give location permission'}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Location bar */}
      <View className="mx-3 rounded-xl border border-gray-200 bg-[#f7f8fa] flex-row items-center gap-2.5 py-[11px] px-3.5 overflow-hidden">
        <Ionicons name="locate-outline" size={16} color="#6b7280" />
        <Text className="flex-1 text-xs text-gray-700" numberOfLines={1}>
          You're at <Text className="font-semibold">{nearestName ?? plantName}</Text>
          {gpsAccuracy != null ? `  ·  GPS ±${gpsAccuracy} m` : ''}
        </Text>
        <Pressable onPress={onRefreshGps} disabled={isLocatingGps} hitSlop={8}>
          <Text className={`text-xs font-semibold text-gray-900 underline${isLocatingGps ? ' opacity-50' : ''}`}>
            {isLocatingGps ? 'Locating…' : 'Refresh'}
          </Text>
        </Pressable>
      </View>

      {/* Area cards */}
      <View className="gap-2.5 mt-2.5 px-3 pb-1">
        {!locationReady && !locationError && (
          <Text className="text-center text-xs text-gray-500 py-4">
            {isLocatingGps ? 'Getting your current location…' : 'Waiting for your current location…'}
          </Text>
        )}
        {locationReady && areas.length === 0 && (
          <Text className="text-center text-xs text-gray-500 py-4">No punch area allotted</Text>
        )}
        {locationReady && areas.map(area => {
          const isSelected = selectedAreaId === area.id;
          const isLocked   = !area.inRange;
          const dist       = area.distance == null ? null
            : area.distance < 1000 ? `${area.distance} m`
            : `${(area.distance / 1000).toFixed(1)} km`;

          return (
            <Pressable
              key={area.id}
              onPress={isLocked ? undefined : () => onSelectArea(area.id)}
              disabled={isLocked}
              className={[
                'flex-row items-center gap-3 p-3.5 rounded-xl border-[1.5px]',
                isSelected ? 'border-green-700 bg-white'
                : isLocked  ? 'border-gray-200 bg-gray-50'
                :              'border-[#1f2a5c] bg-white',
              ].join(' ')}
            >
              {/* Icon */}
              <View className={`w-[38px] h-[38px] rounded-[10px] items-center justify-center ${isLocked ? 'bg-gray-200' : 'bg-green-100'}`}>
                <Ionicons name={area.iconName} size={18} color={isLocked ? '#9ca3af' : '#166534'} />
              </View>

              {/* Info */}
              <View className="flex-1">
                <Text className={`text-sm font-semibold ${isLocked ? 'text-gray-600' : 'text-gray-900'}`}>
                  {area.name}
                </Text>
                <View className="flex-row items-center gap-2 mt-1">
                  <View className={`px-[7px] py-[2px] rounded-[5px] ${area.inRange ? 'bg-green-100' : 'bg-gray-200'}`}>
                    <Text className={`text-[11px] font-semibold ${area.inRange ? 'text-green-700' : 'text-gray-600'}`}>
                      {area.distance == null ? 'Allotted' : area.inRange ? 'In range' : 'Out of range'}
                    </Text>
                  </View>
                  <Text className="text-xs text-gray-500">
                    {[dist ? `${dist} away` : null, area.subtitle].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </View>

              {/* Right indicator */}
              {isLocked ? (
                <Ionicons name="lock-closed" size={14} color="#9ca3af" />
              ) : (
                <View className={`w-5 h-5 rounded-full border-[1.5px] items-center justify-center ${isSelected ? 'border-green-700 bg-green-700' : 'border-gray-400'}`}>
                  {isSelected && <View className="w-2 h-2 rounded-full bg-white" />}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </>
  );
}
