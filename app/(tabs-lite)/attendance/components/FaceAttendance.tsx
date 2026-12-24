import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { authedFetch } from '@/hooks/api/authed-fetch';
import { getBffUserProfile } from '@/hooks/auth/bff-session';
import { getApiBaseUrl } from '@/constants/api';
import { FaceCamera } from './FaceCamera';

// Face validation: POST multipart { employeeID, organizationCode, dateTime, latitude, longitude, accuracy, punchPhoto }
// with X-Tenant / X-user headers. The server runs geofence + face checks and returns the punch result.
const getPunchUrl = () =>
  process.env.EXPO_PUBLIC_FACE_VALIDATE_URL ?? `${getApiBaseUrl()}/api/command/attendance/punch/validate/face`;

// ─── Types ────────────────────────────────────────────────────────────────────

type PunchState = 'idle' | 'uploading' | 'success' | 'punch_failed' | 'error';
type GeoCoords  = { latitude: number; longitude: number; accuracy: number };

type PunchResponse = {
  _id?:              string;
  employeeID?:       string;
  dateTime?:         string;
  matchedSiteCode?:  string | null;
  status:            string;
  validated:         boolean;
  geofenceValidated?: boolean;
  faceMatched?:      boolean;
  faceMatchScore?:   number;
  faceLiveScore?:    number;
  punchPhotoPath?:   string;
  errorDescription?: string | null;
  validationStage?:  string;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function dataUriToBlob(dataUri: string): Blob {
  try {
    const parts    = dataUri.split(',');
    const base64   = parts[1] || parts[0];
    const mimeMatch = parts[0]?.match(/:(.*?);/);
    const mime     = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary   = atob(base64);
    const array    = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
    return new Blob([array], { type: mime });
  } catch {
    return new Blob([], { type: 'image/jpeg' });
  }
}

async function submitPunch(opts: {
  base64Image: string;
  employeeID?: string;
  tenantCode?: string;
  organizationCode?: string;
  geo?: GeoCoords;
}): Promise<PunchResponse> {
  let { base64Image, employeeID, tenantCode, organizationCode, geo } = opts;
  if (!employeeID || !tenantCode) {
    const profile = await getBffUserProfile();
    if (profile) {
      if (!employeeID) employeeID = profile.username;
      if (!tenantCode) tenantCode = profile.tenantCode;
    }
  }
  const form = new FormData();
  form.append('employeeID', employeeID || '');
  form.append('organizationCode', organizationCode || tenantCode || '');
  form.append('dateTime', new Date().toISOString());
  if (geo) {
    form.append('latitude', String(geo.latitude));
    form.append('longitude', String(geo.longitude));
    form.append('accuracy', String(geo.accuracy));
  }
  if (Platform.OS === 'web') {
    form.append('punchPhoto', dataUriToBlob(base64Image), 'punch.jpg');
  } else {
    form.append('punchPhoto', { uri: base64Image, name: 'punch.jpg', type: 'image/jpeg' } as any);
  }
  const res = await authedFetch(getPunchUrl(), {
    method: 'POST',
    headers: { 'X-user': employeeID || 'default-user', 'X-Tenant': tenantCode || 'default' },
    body: form,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    if (res.status === 403) throw new Error(`Forbidden (403): ${body || 'You do not have permission.'}`);
    throw new Error(`Server ${res.status}: ${body || res.statusText}`);
  }
  return (await res.json()) as PunchResponse;
}

function hhmm(iso: string) {
  if (!iso) return '--:--';
  try {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch { return '--:--'; }
}

function fmtDate(iso: string) {
  if (!iso) return '';
  try {
    return new Date(iso)
      .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
      .toUpperCase();
  } catch { return ''; }
}

function minsFromHHMM(t: string) {
  const [h, m] = t.split(':').map(Number);
  return isNaN(h) || isNaN(m) ? 0 : h * 60 + m;
}

// ─── Diagonal stripe hero background ─────────────────────────────────────────

function StripesBg() {
  return (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
        <View
          key={i}
          style={{
            position: 'absolute',
            width: 20,
            height: 320,
            backgroundColor: 'rgba(255,255,255,0.07)',
            transform: [{ rotate: '135deg' }],
            left: i * 54 - 60,
            top: -80,
          }}
        />
      ))}
    </>
  );
}

// ─── FaceAttendanceModal ──────────────────────────────────────────────────────

export function FaceAttendanceModal({
  visible,
  geo,
  employeeId,
  tenantCode,
  organizationCode,
  onClose,
  areaName       = 'Main Gate',
  punchDirection = 'in',
  firstPunchTime,
}: {
  visible:          boolean;
  geo?:             GeoCoords;
  employeeId?:      string;
  tenantCode?:      string;
  organizationCode?: string;
  onClose:          () => void;
  areaName?:        string;
  punchDirection?:  'in' | 'out';
  firstPunchTime?:  string;
}) {
  const insets = useSafeAreaInsets();

  const [state,        setState]        = useState<PunchState>('idle');
  const [errorMsg,     setErrorMsg]     = useState('');
  const [punchResult,  setPunchResult]  = useState<PunchResponse | null>(null);
  const [guidance, setGuidance] = useState('Hold still and blink once.');
  const livenessPassedRef = useRef(false);
  const camKey = useRef(0);

  useEffect(() => {
    if (visible) {
      setState('idle'); setErrorMsg(''); setPunchResult(null); setGuidance('Hold still and blink once.'); livenessPassedRef.current = false;
    }
  }, [visible]);

  const handleClose = useCallback(() => {
    setState('idle'); setErrorMsg(''); setGuidance('Hold still and blink once.'); livenessPassedRef.current = false; onClose();
  }, [onClose]);

  const handleRetry = useCallback(() => {
    setState('idle'); setErrorMsg(''); setGuidance('Hold still and blink once.'); livenessPassedRef.current = false; camKey.current += 1;
  }, []);

  const handleCameraMessage = useCallback(
    async (event: { nativeEvent: { data: string } }) => {
      let msg: { type: string; data?: string; message?: string; level?: string; blinkConfirmed?: boolean };
      try { msg = JSON.parse(event.nativeEvent.data); } catch { return; }
      if (msg.type === 'log') {
        console.log(`[FacePunch camera:${msg.level ?? 'info'}] ${msg.message ?? ''}`);
        return;
      }
      if (msg.type === 'guidance' && msg.message) { setGuidance(msg.message); return; }
      if (msg.type === 'face_detected') return;
      if (msg.type === 'blink_detected') { livenessPassedRef.current = true; return; }
      if (msg.type === 'photo' && msg.data) {
        try {
          if (msg.blinkConfirmed !== true && !livenessPassedRef.current) {
            console.warn('[FacePunch] Photo event rejected: blink confirmation missing');
            throw new Error('Live face check failed. Please look at the camera and blink once.');
          }
          console.log('[FacePunch] Blink proof received; sending face validation request');
          setState('uploading');
          const profile = await getBffUserProfile();
          const result  = await submitPunch({
            base64Image: msg.data,
            employeeID:  employeeId || profile?.username  || '',
            tenantCode:  tenantCode || profile?.tenantCode || '',
            organizationCode,
            geo,
          });
          console.log('[FacePunch] Face validation response', {
            status: result.status,
            validated: result.validated,
            faceMatched: result.faceMatched,
            faceLiveScore: result.faceLiveScore,
            validationStage: result.validationStage,
          });
          setPunchResult(result);
          setState(result.validated === true ? 'success' : 'punch_failed');
        } catch (err) {
          console.error('[FacePunch] Face validation request failed', err);
          setErrorMsg(err instanceof Error ? err.message : 'Failed to submit punch');
          setState('error');
        }
      } else if (msg.type === 'error') {
        setErrorMsg(msg.message ?? 'Camera error');
        setState('error');
      }
    },
    [employeeId, tenantCode, organizationCode, geo]
  );

  const dirLabel   = punchDirection === 'out' ? 'OUT' : 'IN';
  const punchTime  = hhmm(punchResult?.dateTime ?? '');
  const punchDate  = fmtDate(punchResult?.dateTime ?? new Date().toISOString());

  // Compute total worked + status for success screen
  const { workedDisplay, dayStatus } = (() => {
    if (!firstPunchTime || !punchResult?.dateTime) return { workedDisplay: null, dayStatus: null };
    try {
      const inMins  = minsFromHHMM(firstPunchTime);
      const outMins = minsFromHHMM(hhmm(punchResult.dateTime));
      const worked  = Math.max(0, outMins - inMins);
      return {
        workedDisplay: `${Math.floor(worked / 60)}h ${String(worked % 60).padStart(2, '0')}m`,
        dayStatus:     worked >= 480 ? 'Full day' : 'Half day',
      };
    } catch { return { workedDisplay: null, dayStatus: null }; }
  })();

  return (
    <Modal visible={visible} transparent={false} animationType="slide" onRequestClose={handleClose}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1117" />

      {/* ── CAMERA SCREEN (Step 2) ───────────────────────────────────────── */}
      {(state === 'idle' || state === 'uploading') && (
        <View className="flex-1" style={{ backgroundColor: '#0d1117' }}>

          {/* Header */}
          <View
            className="flex-row items-center px-4 pb-3 gap-3"
            style={{ paddingTop: insets.top + 14 }}
          >
            <Pressable onPress={handleClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-white text-[17px] font-bold">Face punch</Text>
              <Text style={{ color: '#9aa4b2' }} className="text-xs mt-0.5">Step 2 of 2 · Verify it's you</Text>
            </View>
            <Pressable hitSlop={8}>
              <Ionicons name="camera-outline" size={22} color="#9aa4b2" />
            </Pressable>
          </View>

          {/* Location / area bar */}
          <View
            className="mx-2.5 mb-2 rounded-lg flex-row items-center px-3 py-2.5 gap-3"
            style={{ backgroundColor: '#1c2230' }}
          >
            <View className="rounded px-2 py-1" style={{ backgroundColor: '#3a4254' }}>
              <Text className="text-white font-extrabold tracking-wide" style={{ fontSize: 9 }}>{dirLabel}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-white font-bold" style={{ fontSize: 11 }} numberOfLines={1}>{areaName}</Text>
              <Text style={{ color: '#60a5fa', fontSize: 9, marginTop: 1 }}>
                In range{firstPunchTime ? ` · punched in ${firstPunchTime}` : ''}
              </Text>
            </View>
            <Pressable hitSlop={8}>
              <Text style={{ color: '#4ade80', fontSize: 10, fontWeight: '700', textDecorationLine: 'underline' }}>Change</Text>
            </Pressable>
          </View>

          {/* Camera area */}
          <View className="flex-1">
            {state === 'idle' ? (
              <FaceCamera key={camKey.current} onMessage={handleCameraMessage} />
            ) : (
              <View className="flex-1 items-center justify-center gap-4" style={{ backgroundColor: '#0d1117' }}>
                <ActivityIndicator size="large" color="#22c55e" />
                <Text style={{ color: '#9aa4b2', fontSize: 14, fontWeight: '600' }}>
                  Sending photo to backend for face validation…
                </Text>
              </View>
            )}
          </View>

          {/* Instructions + note */}
          <View className="items-center px-6 pt-4 pb-2">
            <Text className="text-white font-extrabold text-center" style={{ fontSize: 15 }}>
              {guidance}
            </Text>
            <Text className="text-center mt-1.5" style={{ color: '#9aa4b2', fontSize: 10, lineHeight: 16 }}>
              Keep your face inside the oval. Remove helmet or mask.
            </Text>
          </View>

          <View style={{ paddingBottom: insets.bottom + 16, paddingHorizontal: 16 }}>
            <Text className="text-center" style={{ color: '#64748b', fontSize: 10 }}>
              {areaName} · location attached automatically
            </Text>
          </View>
        </View>
      )}

      {/* ── SUCCESS SCREEN ────────────────────────────────────────────────── */}
      {state === 'success' && (
        <View className="flex-1" style={{ backgroundColor: '#f1f2f5' }}>

          {/* Green hero with diagonal stripes */}
          <View
            className="overflow-hidden"
            style={{
              backgroundColor: '#15803d',
              paddingTop: insets.top + 24,
              paddingBottom: 20,
              paddingHorizontal: 16,
            }}
          >
            <StripesBg />
            {/* Checkmark circle */}
            <View className="w-8 h-8 rounded-full bg-white items-center justify-center mb-3">
              <Ionicons name="checkmark" size={18} color="#15803d" strokeWidth={3} />
            </View>
            <Text className="font-bold tracking-widest" style={{ color: 'rgba(255,255,255,0.9)', fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.6 }}>
              Punch recorded · {punchDate}
            </Text>
            <Text className="text-white font-black mt-0.5" style={{ fontSize: 24, letterSpacing: -0.5 }}>
              PUNCHED {dirLabel}
            </Text>
            <Text className="font-semibold mt-1" style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11 }}>
              {punchTime}{areaName ? ` · ${areaName}` : ''} · Face verified
            </Text>
          </View>

          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: 10, paddingTop: 12, gap: 8 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Section label */}
            <Text style={{ fontSize: 9, fontWeight: '700', color: '#6b7280', letterSpacing: 0.5, textTransform: 'uppercase', marginLeft: 4, marginBottom: 6 }}>
              Today's Punches
            </Text>

            {/* Punches card */}
            <View className="bg-white rounded-xl overflow-hidden" style={{ borderRadius: 8 }}>
              {/* IN row */}
              {firstPunchTime && (
                <View className="flex-row items-center px-3 py-2.5 gap-3">
                  <View className="rounded px-1.5 py-1 items-center justify-center" style={{ backgroundColor: '#dcfce7', minWidth: 28 }}>
                    <Text style={{ color: '#15803d', fontSize: 9, fontWeight: '800' }}>IN</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="font-bold text-gray-900" style={{ fontSize: 13 }}>{firstPunchTime}</Text>
                    <Text style={{ color: '#6b7280', fontSize: 9, marginTop: 1 }}>{areaName}</Text>
                  </View>
                </View>
              )}

              {/* OUT row */}
              <View
                className="flex-row items-center px-3 py-2.5 gap-3"
                style={{ borderTopWidth: firstPunchTime ? 1 : 0, borderTopColor: '#eef0f3' }}
              >
                <View className="rounded px-1.5 py-1 items-center justify-center" style={{ backgroundColor: '#e5e7eb', minWidth: 28 }}>
                  <Text style={{ color: '#111827', fontSize: 9, fontWeight: '800' }}>{dirLabel}</Text>
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-gray-900" style={{ fontSize: 13 }}>{punchTime}</Text>
                  <Text style={{ color: '#6b7280', fontSize: 9, marginTop: 1 }}>{areaName}</Text>
                </View>
                <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: '#dcfce7' }}>
                  <Text style={{ color: '#15803d', fontSize: 9, fontWeight: '700' }}>Just now</Text>
                </View>
              </View>
            </View>

            {/* Summary card */}
            {workedDisplay && (
              <View className="bg-white flex-row px-3 py-3 gap-8" style={{ borderRadius: 8, marginTop: 2 }}>
                <View>
                  <Text style={{ fontSize: 9, color: '#6b7280', marginBottom: 2 }}>Total worked</Text>
                  <Text className="font-extrabold text-gray-900" style={{ fontSize: 16 }}>{workedDisplay}</Text>
                </View>
                <View>
                  <Text style={{ fontSize: 9, color: '#6b7280', marginBottom: 2 }}>Status</Text>
                  <Text className="font-bold" style={{ fontSize: 12, color: '#16a34a' }}>{dayStatus}</Text>
                </View>
              </View>
            )}

            {/* Note */}
            <Text style={{ fontSize: 9, color: '#6b7280', lineHeight: 15, marginHorizontal: 4, marginTop: 2 }}>
              Punches are accepted{' '}
              <Text style={{ color: '#ea580c', fontWeight: '600' }}>only inside your allotted areas.</Text>
              {' '}All punches appear in Attendance.
            </Text>
          </ScrollView>

          {/* Footer buttons */}
          <View
            className="flex-row gap-2 px-3 bg-white border-t border-gray-200 pt-3"
            style={{ paddingBottom: insets.bottom + 12 }}
          >
            <Pressable
              onPress={handleClose}
              className="flex-1 items-center py-3 rounded-lg"
              style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#d9dde3' }}
            >
              <Text className="font-bold" style={{ fontSize: 11, color: '#111827' }}>View attendance</Text>
            </Pressable>
            <Pressable
              onPress={handleClose}
              className="flex-1 items-center py-3 rounded-lg"
              style={{ backgroundColor: '#1a1f2e' }}
            >
              <Text className="font-bold" style={{ fontSize: 11, color: '#fff' }}>Done</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* ── PUNCH FAILED ─────────────────────────────────────────────────── */}
      {state === 'punch_failed' && punchResult && (
        <View className="flex-1 items-center justify-center px-6 gap-4" style={{ backgroundColor: '#0d1117' }}>
          <View className="w-16 h-16 rounded-full items-center justify-center" style={{ backgroundColor: 'rgba(245,158,11,0.15)' }}>
            <Ionicons name="warning" size={40} color="#f59e0b" />
          </View>
          <Text className="text-white font-bold text-center" style={{ fontSize: 18 }}>Punch Not Recorded</Text>
          <Text className="text-center" style={{ color: '#9aa4b2', fontSize: 13 }}>
            {punchResult.errorDescription || 'Verification failed — please contact HR.'}
          </Text>
          <View className="w-full gap-2 mt-2">
            <View className="rounded-xl px-4 py-3 flex-row items-center gap-2" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
              <Ionicons name={punchResult.faceMatched ? 'person-circle' : 'person-circle-outline'} size={16} color={punchResult.faceMatched ? '#4ade80' : '#f87171'} />
              <Text className="text-white text-sm flex-1">{punchResult.faceMatched ? 'Face: Matched' : 'Face: Not matched'}{typeof punchResult.faceMatchScore === 'number' ? ` (${Math.round(punchResult.faceMatchScore * 100)}%)` : ''}</Text>
            </View>
          </View>
          <View className="flex-row gap-3 w-full mt-2" style={{ paddingBottom: insets.bottom + 8 }}>
            <Pressable onPress={handleRetry} className="flex-1 rounded-xl py-4 items-center flex-row justify-center gap-2" style={{ backgroundColor: '#3b82f6' }}>
              <Ionicons name="refresh-outline" size={18} color="#fff" />
              <Text className="text-white text-sm font-bold">Retry</Text>
            </Pressable>
            <Pressable onPress={handleClose} className="flex-1 rounded-xl py-4 items-center" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}>
              <Text className="text-white text-sm font-bold">Close</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* ── ERROR ─────────────────────────────────────────────────────────── */}
      {state === 'error' && (
        <View className="flex-1 items-center justify-center px-6 gap-4" style={{ backgroundColor: '#0d1117' }}>
          <View className="w-16 h-16 rounded-full items-center justify-center" style={{ backgroundColor: 'rgba(248,113,113,0.15)' }}>
            <Ionicons name="close-circle" size={40} color="#f87171" />
          </View>
          <Text className="text-white font-bold" style={{ fontSize: 18 }}>Something went wrong</Text>
          <Text className="text-center" style={{ color: '#9aa4b2', fontSize: 13 }}>{errorMsg}</Text>
          <Pressable
            onPress={handleRetry}
            className="w-full rounded-xl py-4 items-center flex-row justify-center gap-2"
            style={{ backgroundColor: '#3b82f6', marginBottom: insets.bottom + 8 }}
          >
            <Ionicons name="refresh-outline" size={20} color="#fff" />
            <Text className="text-white font-bold" style={{ fontSize: 15 }}>Try Again</Text>
          </Pressable>
        </View>
      )}
    </Modal>
  );
}

// ─── FaceAttendanceButton ─────────────────────────────────────────────────────

type ButtonState = 'idle' | 'locating' | 'loc_error';

async function requestLocation(): Promise<GeoCoords> {
  if (Platform.OS === 'web') {
    if (typeof navigator !== 'undefined' && navigator.permissions) {
      try {
        const s = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
        if (s.state === 'denied') throw new Error('PERMANENTLY_DENIED');
      } catch (e) {
        if ((e as Error).message === 'PERMANENTLY_DENIED') throw e;
      }
    }
    return new Promise((resolve, reject) => {
      if (!navigator?.geolocation) { reject(new Error('Geolocation is not supported on this device.')); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy }),
        (err) => {
          if (err.code === 1) reject(new Error('BROWSER_DENIED'));
          else if (err.code === 2) reject(new Error('GPS signal unavailable.\nMake sure Location Services are turned on and try again.'));
          else reject(new Error('Location timed out.\nMove to an area with better signal and try again.'));
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
      );
    });
  }
  const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    if (!canAskAgain) throw new Error('PERMANENTLY_DENIED');
    throw new Error('Location permission denied.\nPlease tap "Allow" when asked for location access.');
  }
  try {
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { latitude: loc.coords.latitude, longitude: loc.coords.longitude, accuracy: loc.coords.accuracy ?? 0 };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('timeout')) throw new Error('Location timed out.\nMove to an area with better signal and try again.');
    throw new Error('GPS signal unavailable.\nMake sure Location Services are turned on and try again.');
  }
}

export function FaceAttendanceButton() {
  const [btnState,    setBtnState]    = useState<ButtonState>('idle');
  const [locErrMsg,   setLocErrMsg]   = useState('');
  const [isPermanent, setIsPermanent] = useState(false);
  const [showModal,   setShowModal]   = useState(false);
  const [geo,         setGeo]         = useState<GeoCoords>({ latitude: 0, longitude: 0, accuracy: 0 });

  const handlePress = async () => {
    if (btnState === 'locating') return;
    setBtnState('locating'); setLocErrMsg(''); setIsPermanent(false);
    try {
      const coords = await requestLocation();
      setGeo(coords); setBtnState('idle'); setShowModal(true);
    } catch (err) {
      const raw  = err instanceof Error ? err.message : 'Could not get location';
      const isPerm = raw === 'PERMANENTLY_DENIED';
      const isBrowserDenied = raw === 'BROWSER_DENIED';
      setIsPermanent(isPerm);
      setLocErrMsg(isPerm
        ? Platform.OS === 'web'
          ? 'Location is blocked by your browser.\nClick the 🔒 lock icon → Location → Allow, then retry.'
          : 'Location is permanently blocked.\nOpen Settings → App Permissions → Location → Allow.'
        : isBrowserDenied ? 'You blocked location access. Click "Grant Location" to ask again.' : raw
      );
      setBtnState('loc_error');
    }
  };

  const openSettings     = useCallback(() => { Linking.openSettings().catch(() => {}); }, []);
  const handleModalClose = useCallback(() => { setShowModal(false); setBtnState('idle'); setLocErrMsg(''); setIsPermanent(false); }, []);
  const isLocating = btnState === 'locating';
  const hasLocErr  = btnState === 'loc_error';

  return (
    <>
      <Pressable
        onPress={handlePress}
        disabled={isLocating}
        className="flex-row items-center justify-between bg-blue-600 rounded-[14px] mx-3.5 mt-3.5 px-3.5 py-3"
        style={({ pressed }) => ({ opacity: pressed || isLocating ? 0.82 : 1 })}
      >
        <View className="flex-row items-center gap-3">
          <View className="w-[38px] h-[38px] rounded-[10px] bg-white/20 items-center justify-center">
            {isLocating ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="scan-circle-outline" size={22} color="#fff" />}
          </View>
          <View>
            <Text className="text-[14px] font-bold text-white">Face Attendance</Text>
            <Text className="text-[11px] text-white/70 font-medium mt-[1px]">
              {isLocating ? 'Getting your location…' : 'Blink to verify & mark your punch'}
            </Text>
          </View>
        </View>
        {!isLocating && <Ionicons name="arrow-forward" size={16} color="rgba(255,255,255,0.8)" />}
      </Pressable>

      {hasLocErr && (
        <View className="mx-3.5 mt-2 bg-orange-50 rounded-xl border border-orange-200 p-3">
          <View className="flex-row items-start gap-2">
            <Ionicons name="location-outline" size={18} color="#c2410c" style={{ marginTop: 1 }} />
            <View className="flex-1">
              <Text className="text-[13px] font-bold text-orange-900 mb-[3px]">Location Required</Text>
              <Text className="text-xs text-orange-600 leading-[17px]">
                {locErrMsg || (Platform.OS === 'web'
                  ? 'Location is blocked. Click the lock icon in the address bar to allow.'
                  : 'Location is permanently blocked. Open Settings to allow it.')}
              </Text>
            </View>
          </View>
          {Platform.OS !== 'web' && (
            <View className="gap-2 mt-2.5">
              <Pressable onPress={openSettings} className="bg-orange-900 rounded-lg py-[9px] flex-row items-center justify-center gap-1.5">
                <Ionicons name="settings-outline" size={15} color="#fff" />
                <Text className="text-white text-[13px] font-bold">Open Settings</Text>
              </Pressable>
              {!isPermanent && (
                <Pressable onPress={handlePress} className="bg-orange-500 rounded-lg py-[9px] flex-row items-center justify-center gap-1.5">
                  <Ionicons name="refresh-outline" size={15} color="#fff" />
                  <Text className="text-white text-[13px] font-bold">Retry</Text>
                </Pressable>
              )}
            </View>
          )}
          {Platform.OS === 'web' && (
            <Pressable onPress={handlePress} className="mt-2.5 bg-orange-500 rounded-lg py-2.5 flex-row items-center justify-center gap-1.5">
              <Ionicons name="locate-outline" size={15} color="#fff" />
              <Text className="text-white text-[13px] font-bold">Grant Location</Text>
            </Pressable>
          )}
        </View>
      )}

      <FaceAttendanceModal visible={showModal} geo={geo} onClose={handleModalClose} />
    </>
  );
}
