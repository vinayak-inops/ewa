import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getApiBaseUrl } from '@/constants/api';
import { authedFetch } from '@/hooks/api/authed-fetch';
import { usePostRequest } from '@/hooks/api/usePostRequest';
import { getBffUserProfile } from '@/hooks/auth/bff-session';
import { FaceCamera } from '../components/FaceCamera';

const getUploadUrl = () => `${getApiBaseUrl()}/api/command/attendance/uploadDocument`;
const UPLOAD_PATH = 'enrolledPhoto';

type Step = 'intro' | 'camera' | 'uploading' | 'success' | 'error';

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

  const [step, setStep] = useState<Step>('camera');
  const [errorMsg, setErrorMsg] = useState('');
  const [camKey, setCamKey] = useState(0);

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
    let msg: { type: string; data?: string; message?: string };
    try { msg = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (msg.type === 'photo' && msg.data) void upload(msg.data);
    else if (msg.type === 'error') { setErrorMsg(msg.message ?? 'Camera error'); setStep('error'); }
  }, [upload]);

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
          <FaceCamera key={camKey} mode="auto" onMessage={onCameraMessage} />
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

      {step !== 'camera' && step !== 'uploading' && (
        <View className="bg-white border-t border-[#e3e7e5] px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
          <Pressable
            onPress={() => {
              if (step === 'success') goPunch();
              else { setCamKey((k) => k + 1); setStep('camera'); }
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
