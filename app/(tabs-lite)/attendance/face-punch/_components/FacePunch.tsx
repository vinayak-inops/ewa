import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text } from 'react-native';

import { getApiBaseUrl } from '@/constants/api';
import { authedFetch } from '@/hooks/api/authed-fetch';
import { getBffUserProfile } from '@/hooks/auth/bff-session';
import { FaceAttendanceModal } from '../../components/FaceAttendance';

type GeofenceResponse = { _id?: string; validated?: boolean; geofenceValidated?: boolean; errorDescription?: string | null };
const getGeofenceValidationUrl = () =>
  process.env.EXPO_PUBLIC_GEOFENCE_VALIDATE_URL ?? `${getApiBaseUrl()}/api/command/attendance/punch/validate/geofence`;

export function FacePunch({
  areaName = '',
  punchDirection = 'in',
  firstPunchTime,
  employeeId,
  tenantCode,
  organizationCode,
  currentCoords,
}: {
  areaName?:       string;
  punchDirection?: 'in' | 'out';
  firstPunchTime?: string;
  employeeId?: string;
  tenantCode?: string;
  organizationCode?: string;
  currentCoords: { latitude: number; longitude: number; accuracy: number } | null;
}) {
  const [showModal, setShowModal] = useState(false);
  const [validating, setValidating] = useState(false);
  const [geofenceValidationId, setGeofenceValidationId] = useState<string | undefined>();
  const handlePress = async () => {
    if (validating) return;
    if (!currentCoords) {
      Alert.alert('Location unavailable', 'Allow location access and refresh GPS before punching.');
      return;
    }
    setValidating(true);
    try {
      const profile = await getBffUserProfile();
      const tenant = tenantCode || profile?.tenantCode || '';
      const employee = employeeId || profile?.username || '';
      const organization = organizationCode || tenant;
      if (!tenant || !employee || !organization) {
        throw new Error('Employee or organization details are missing. Please sign in again.');
      }
      const response = await authedFetch(getGeofenceValidationUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          tenant,
          data: {
            employeeID: employee,
            organizationCode: organization,
            dateTime: new Date().toISOString(),
            latitude: currentCoords.latitude,
            longitude: currentCoords.longitude,
            accuracy: currentCoords.accuracy,
          },
        }),
      });
      const body = await response.json().catch(() => ({})) as GeofenceResponse;
      if (!response.ok || !(body.validated === true || body.geofenceValidated === true)) {
        throw new Error(body.errorDescription || `Geofence validation failed (${response.status}).`);
      }
      if (!body._id) throw new Error('Geofence validation succeeded without a validation ID. Please try again.');
      setGeofenceValidationId(body._id);
      setShowModal(true);
    } catch (error) {
      Alert.alert('Geofence validation failed', error instanceof Error ? error.message : 'Could not validate your location.');
    } finally {
      setValidating(false);
    }
  };
  const handleModalClose = useCallback(() => setShowModal(false), []);

  return (
    <>
      {/* Trigger button */}
      <Pressable
        onPress={handlePress}
        className="w-full rounded-[10px] py-[15px] items-center justify-center flex-row gap-2.5 bg-[#166534]"
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {validating ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="scan-circle-outline" size={20} color="#fff" />}
        <Text className="text-white text-[15px] font-semibold">{validating ? 'Checking location…' : 'Face punch'}</Text>
      </Pressable>

      {/* Camera modal */}
      <FaceAttendanceModal
        visible={showModal}
        geo={currentCoords ? { ...currentCoords } : undefined}
        validationId={geofenceValidationId}
        onClose={handleModalClose}
        areaName={areaName}
        punchDirection={punchDirection}
        firstPunchTime={firstPunchTime}
      />
    </>
  );
}
