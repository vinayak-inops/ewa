import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getApiBaseUrl } from '@/constants/api';
import { authedFetch } from '@/hooks/api/authed-fetch';
import { usePostRequest } from '@/hooks/api/usePostRequest';
import { getBffUserProfile } from '@/hooks/auth/bff-session';
import { FaceCamera } from '../components/FaceCamera';

const getUploadUrl = () => `${getApiBaseUrl()}/api/command/attendance/uploadDocument`;
const UPLOAD_PATH = 'enrolledPhoto';

type Step = 'intro' | 'camera' | 'review' | 'uploading' | 'success' | 'error';

function dataUriToBlob(dataUri: string): Blob {
  const parts = dataUri.split(',');
  const binary = atob(parts[1] || parts[0]);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
  return new Blob([arr], { type: 'image/jpeg' });
}

export default function RegisterFaceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    employeeId?: string; employeeDbId?: string; employeeName?: string; tenantCode?: string; organizationCode?: string;
  }>();

  const [step, setStep] = useState<Step>('intro');
  const [errorMsg, setErrorMsg] = useState('');
  const [camKey, setCamKey] = useState(0);
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  const blinkConfirmedRef = useRef(false);
  const [liveFaceConfirmed, setLiveFaceConfirmed] = useState(false);
  const [captureTrigger, setCaptureTrigger] = useState(0);
  const [captureRequested, setCaptureRequested] = useState(false);

  const [storedPath, setStoredPath] = useState('');

  const { post: postEmployee } = usePostRequest<any>({
    url: 'contract_employee',
    onSuccess: () => setStep('success'),
    onError: (e) => { setErrorMsg(e.message || 'Failed to save enrolled photo'); setStep('error'); },
  });

  const upload = useCallback(async (photo: string) => {
    setStep('uploading');
    try {
      const profile = await getBffUserProfile();
      const tenantCode = params.tenantCode || profile?.tenantCode || '';

      // 1) Upload the captured photo → server returns the stored path
      const form = new FormData();
      if (Platform.OS === 'web') form.append('file', dataUriToBlob(photo), `${params.employeeId}.jpg`);
      else form.append('file', { uri: photo, name: `${params.employeeId}.jpg`, type: 'image/jpeg' } as any);
      form.append('path', UPLOAD_PATH);

      const res = await authedFetch(getUploadUrl(), {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: form,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Upload failed (${res.status}): ${body || res.statusText}`);
      }
      const raw = (await res.text()).trim();
      let serverPath = raw.replace(/^"|"$/g, '');
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed === 'string') serverPath = parsed;
      } catch { /* plain-text path */ }
      if (!serverPath) throw new Error('Upload returned no file path');

      setStoredPath(serverPath);

      // Employee record _id (passed from the select screen; looked up by employee ID if missing)
      let recordId = params.employeeDbId;
      if (!recordId) {
        const gqlUrl = process.env.EXPO_PUBLIC_GRAPHQL_URL ?? `${getApiBaseUrl()}/graphql`;
        const gqlRes = await authedFetch(gqlUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            query: `query { searchEmployeesByRole(search: ${JSON.stringify(params.employeeId ?? '')}, hierarchyFilters: null, offset: 0, limit: 20, criteriaRequests: null) { data { _id employeeID } } }`,
          }),
        });
        const gql = await gqlRes.json();
        recordId = (gql?.data?.searchEmployeesByRole?.data ?? [])
          .find((e: any) => e.employeeID === params.employeeId)?._id;
      }
      if (!recordId) throw new Error('Employee record id not found');

      // 2) Save the stored path on the employee record (success/error handled by usePostRequest)
      await postEmployee({
        tenant: tenantCode,
        action: 'update',
        id: recordId,
        event: '',
        collectionName: 'contract_employee',
        data: { enrolledPhoto: serverPath, hasEnrolledPhoto: true },
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Registration failed');
      setStep('error');
    }
  }, [params.employeeId, params.employeeDbId, params.tenantCode, postEmployee]);

  const onCameraMessage = useCallback((event: { nativeEvent: { data: string } }) => {
    let msg: { type: string; data?: string; message?: string; blinkConfirmed?: boolean };
    try { msg = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (msg.type === 'blink_detected') {
      blinkConfirmedRef.current = true;
      setLiveFaceConfirmed(true);
      return;
    }
    if (msg.type === 'photo' && msg.data) {
      if (!blinkConfirmedRef.current && msg.blinkConfirmed !== true) {
        setErrorMsg('Live face check was not confirmed. Please try again and blink once.');
        setStep('error');
        return;
      }
      setCaptureRequested(false);
      setPendingPhoto(msg.data);
      setStep('review');
    }
    else if (msg.type === 'error') { setErrorMsg(msg.message ?? 'Camera error'); setStep('error'); }
  }, []);

  const goPunch = () =>
    router.replace({
      pathname: '/(tabs-lite)/attendance/face-punch' as any,
      params: { employeeId: params.employeeId, employeeName: params.employeeName },
    });

  return (
    <View className="flex-1 bg-[#f4f6f5]">
      <StatusBar barStyle="light-content" backgroundColor="#14231c" />

      <View className="bg-[#14231c] px-4 pb-4 flex-row items-center gap-3" style={{ paddingTop: insets.top + 14 }}>
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-7 h-7 items-center justify-center">
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </Pressable>
        <View>
          <Text className="text-white text-[18px] font-bold">Register face</Text>
          <Text className="text-[#b8c7bf] text-xs mt-0.5">
            {params.employeeName} ({params.employeeId})
          </Text>
        </View>
      </View>

      {step === 'intro' && (
        <View className="flex-1 items-center justify-center px-8 gap-3">
          <View className="w-20 h-20 rounded-full bg-[#e9f4ec] items-center justify-center">
            <Ionicons name="scan-outline" size={38} color="#1e6b3e" />
          </View>
          <Text className="text-[18px] font-bold text-[#16201b] text-center">Face not registered</Text>
          <Text className="text-sm text-[#5f6b65] text-center leading-5">
            {params.employeeName} has no enrolled photo yet. Register a clear, well-lit face photo before
            punching with face recognition.
          </Text>
        </View>
      )}

      {step === 'camera' && (
        <View className="flex-1">
          <FaceCamera key={camKey} mode="blink-manual" captureTrigger={captureTrigger} onMessage={onCameraMessage} />
        </View>
      )}

      {step === 'review' && pendingPhoto && (
        <View className="flex-1 px-4 pt-5 pb-4 gap-4">
          <View className="flex-row items-center gap-3 rounded-2xl border border-[#cfe5d6] bg-[#edf7f0] px-4 py-3">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-[#d8efdf]">
              <Ionicons name="checkmark-circle" size={24} color="#1e6b3e" />
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-bold text-[#174d2e]">Live face confirmed</Text>
              <Text className="mt-0.5 text-xs text-[#52705c]">Review your photo before submitting.</Text>
            </View>
          </View>

          <View className="rounded-2xl border border-[#e1e7e3] bg-white p-3" style={{ shadowColor: '#183b28', shadowOpacity: 0.08, shadowRadius: 12, elevation: 2 }}>
            <Image
              source={{ uri: pendingPhoto }}
              resizeMode="cover"
              className="w-full overflow-hidden rounded-xl bg-[#e8eeea]"
              style={{ aspectRatio: 16 / 9 }}
            />
            <View className="mt-3 flex-row items-center gap-2 px-1 pb-1">
              <Ionicons name="scan-circle-outline" size={16} color="#1e6b3e" />
              <Text className="text-xs font-medium text-[#5f6b65]">Captured after the live blink check</Text>
            </View>
          </View>

          <Text className="px-1 text-xs leading-5 text-[#718078]">
            Make sure your face is clear and well lit. Retake the photo if it is blurry.
          </Text>
        </View>
      )}

      {step === 'uploading' && (
        <View className="flex-1 items-center justify-center gap-4">
          <ActivityIndicator size="large" color="#1e6b3e" />
          <Text className="text-sm font-semibold text-[#5f6b65]">Registering face…</Text>
        </View>
      )}

      {step === 'success' && (
        <View className="flex-1 items-center justify-center px-8 gap-3">
          <Ionicons name="checkmark-circle" size={72} color="#1e6b3e" />
          <Text className="text-[18px] font-bold text-[#16201b]">Face registered</Text>
          <Text className="text-sm text-[#5f6b65] text-center">You can now continue to face punch.</Text>
        </View>
      )}

      {step === 'error' && (
        <View className="flex-1 items-center justify-center px-8 gap-3">
          <Ionicons name="alert-circle" size={64} color="#b42318" />
          <Text className="text-[18px] font-bold text-[#16201b]">Registration failed</Text>
          <Text className="text-sm text-[#b42318] text-center">{errorMsg}</Text>
        </View>
      )}

      {step === 'camera' ? (
        <View className="bg-white border-t border-[#e3e7e5] px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
          {liveFaceConfirmed ? (
            <Pressable
              disabled={captureRequested}
              onPress={() => { setCaptureRequested(true); setCaptureTrigger((trigger) => trigger + 1); }}
              className={`h-[52px] rounded-xl items-center justify-center ${captureRequested ? 'bg-[#8aa596]' : 'bg-[#1e6b3e]'}`}
            >
              <Text className="text-white text-base font-bold">{captureRequested ? 'Capturing photo…' : 'Capture photo'}</Text>
            </Pressable>
          ) : (
            <Text className="text-center text-sm font-semibold text-[#5f6b65] py-3">
              Center your face and blink once to confirm you are live.
            </Text>
          )}
        </View>
      ) : step === 'review' && pendingPhoto ? (
        <View className="bg-white border-t border-[#e3e7e5] px-4 pt-3 flex-row gap-3" style={{ paddingBottom: insets.bottom + 12 }}>
          <Pressable
            onPress={() => { setPendingPhoto(null); setCaptureRequested(false); setLiveFaceConfirmed(false); blinkConfirmedRef.current = false; setCamKey((k) => k + 1); setStep('camera'); }}
            className="h-[52px] flex-1 flex-row gap-2 rounded-xl items-center justify-center border border-[#1e6b3e] bg-white"
          >
            <Ionicons name="camera-reverse-outline" size={18} color="#1e6b3e" />
            <Text className="text-[#1e6b3e] text-base font-bold">Retake</Text>
          </Pressable>
          <Pressable
            onPress={() => { if (pendingPhoto) void upload(pendingPhoto); }}
            className="h-[52px] flex-1 flex-row gap-2 rounded-xl items-center justify-center bg-[#1e6b3e]"
          >
            <Ionicons name="checkmark" size={18} color="#fff" />
            <Text className="text-white text-base font-bold">Submit photo</Text>
          </Pressable>
        </View>
      ) : step !== 'uploading' && (
        <View className="bg-white border-t border-[#e3e7e5] px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
          <Pressable
            onPress={() => {
              if (step === 'success') goPunch();
              else { setPendingPhoto(null); setCaptureRequested(false); setLiveFaceConfirmed(false); blinkConfirmedRef.current = false; setCamKey((k) => k + 1); setStep('camera'); }
            }}
            className="h-[52px] rounded-xl items-center justify-center bg-[#1e6b3e]"
          >
            <Text className="text-white text-base font-bold">
              {step === 'success' ? 'Continue to face punch' : step === 'error' ? 'Try again' : 'Start registration'}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
