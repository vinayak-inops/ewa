import { getApiBaseUrl } from '@/constants/api';
import { authedFetch } from '@/hooks/api/authed-fetch';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

type AutoStatusUpdateProps = {
  fileId: string;
  onContinue: () => void;
  onClose: () => void;
};

function fmtDateTime(v?: string) {
  if (!v) return '';
  try {
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) +
      ', ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

export default function AutoStatusUpdate({ fileId, onContinue, onClose }: AutoStatusUpdateProps) {
  const [steps, setSteps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seenIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!fileId) return;
    setSteps([]);
    setLoading(true);
    setError(null);
    seenIds.current.clear();

    const sseUrl = `${getApiBaseUrl()}/api/query/attendance/sse?tenant=Midhani&fileId=${fileId}`;
    let aborted = false;
    const controller = new AbortController();

    (async () => {
      try {
        const response = await authedFetch(sseUrl, {
          method: 'GET',
          headers: { Accept: 'text/event-stream', 'Cache-Control': 'no-cache' },
          signal: controller.signal,
        });

        if (!response.ok) { setError(`Server error: ${response.status}`); setLoading(false); return; }
        if (!response.body) { setError('No stream body'); setLoading(false); return; }

        setLoading(false);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() ?? '';

          for (const chunk of chunks) {
            if (!chunk.trim() || chunk.startsWith(':')) continue;
            const lines = chunk.split('\n');
            let eventType = 'message', dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (eventType !== 'reportGeneration' || !dataStr) continue;
            try {
              const parsed = JSON.parse(dataStr);
              const step = parsed?.data;
              if (!step) continue;
              const id = step._id ?? dataStr;
              if (seenIds.current.has(id)) continue;
              seenIds.current.add(id);
              setSteps(prev => [...prev, step].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0)));
            } catch { /* malformed JSON */ }
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') { setError('Connection failed'); setLoading(false); }
      }
    })();

    return () => { aborted = true; controller.abort(); };
  }, [fileId]);

  // ── Loading state ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={{ paddingVertical: 8 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: '#7a8499', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 14 }}>
          Status
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ActivityIndicator size="small" color="#1f6b3f" />
          <Text style={{ fontSize: 12, color: '#7a8499' }}>Loading status updates...</Text>
        </View>
      </View>
    );
  }

  // ── Error state ───────────────────────────────────────────────────────────────
  if (error) {
    return (
      <View style={{ paddingVertical: 8 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: '#7a8499', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 }}>
          Status
        </Text>
        <Text style={{ fontSize: 12, color: '#c53030' }}>Failed to load status updates.</Text>
      </View>
    );
  }

  // ── No steps yet ──────────────────────────────────────────────────────────────
  if (steps.length === 0) {
    return (
      <View style={{ paddingVertical: 8 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: '#7a8499', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 }}>
          Status
        </Text>
        <Text style={{ fontSize: 12, color: '#7a8499' }}>Status is updating. Please wait...</Text>
      </View>
    );
  }

  // ── Timeline ──────────────────────────────────────────────────────────────────
  return (
    <View style={{ paddingVertical: 8 }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: '#7a8499', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 14 }}>
        Status
      </Text>

      {steps.map((step: any, i: number) => {
        const isSuccess = step?.isSuccess === true || step?.isSuccess === 'true';
        const isLast    = i === steps.length - 1;
        const isActive  = !isSuccess && i === steps.findIndex((s: any) => !(s?.isSuccess === true || s?.isSuccess === 'true'));
        const timeLabel = fmtDateTime(step?.timestamp);
        const subText   = isSuccess
          ? (timeLabel || (step?.eventName ?? ''))
          : isActive
            ? (step?.performedBy ? `Waiting for ${step.performedBy}` : 'Waiting for manager')
            : 'You will be notified';

        return (
          <View key={String(step?._id ?? i)} style={{ flexDirection: 'row', gap: 12 }}>
            {/* Dot + line */}
            <View style={{ alignItems: 'center', width: 20 }}>
              <View style={{
                width: 20, height: 20, borderRadius: 10, borderWidth: 2,
                borderColor: isSuccess ? '#1f6b3f' : isActive ? '#f59e0b' : '#d1d5db',
                backgroundColor: isSuccess ? '#1f6b3f' : '#fff',
                alignItems: 'center', justifyContent: 'center',
              }}>
                {isSuccess && <Ionicons name="checkmark" size={11} color="#fff" />}
                {isActive   && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#f59e0b' }} />}
              </View>
              {!isLast && (
                <View style={{ width: 2, flex: 1, minHeight: 28, backgroundColor: isSuccess ? '#1f6b3f' : '#e7eaf0', marginVertical: 2 }} />
              )}
            </View>

            {/* Text */}
            <View style={{ flex: 1, paddingBottom: isLast ? 0 : 16 }}>
              <Text style={{
                fontSize: 13, fontWeight: '600',
                color: isSuccess ? '#1b2333' : isActive ? '#b45309' : '#9aa1ab',
              }}>
                {step?.currentStatus ?? step?.eventName ?? 'Update'}
              </Text>
              <Text style={{ fontSize: 11, color: '#7a8499', marginTop: 2 }}>{subText}</Text>
              {!!step?.eventMessage && (
                <Text style={{ fontSize: 11, color: '#7a8499', marginTop: 2 }}>{step.eventMessage}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
