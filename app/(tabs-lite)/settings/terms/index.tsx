import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Data ─────────────────────────────────────────────────────────────────────

const META = {
  updated:    '1 Jan 2025',
  acceptedOn: '15 Nov 2023',
  grievanceOfficer: 'HR Officer',
  grievanceEmail:   'grievance@inops.tech',
};

type Point = { icon: React.ComponentProps<typeof Ionicons>['name']; color: string; bg: string; text: string };
type Section = { title: string; sub: string; body: string };

const TERMS_POINTS: Point[] = [
  { icon: 'lock-closed-outline',  color: '#3b5bdb', bg: '#e8eefc', text: 'This app is only for you. Never share your MPIN or OTP.' },
  { icon: 'scan-outline',         color: '#1f6b3a', bg: '#e3f1e7', text: 'Punch in and out yourself. Punching for others is not allowed.' },
  { icon: 'wallet-outline',       color: '#dd6b20', bg: '#fff1e0', text: 'Wage advance (EWA) comes from salary you have already earned.' },
];

const PRIVACY_POINTS: Point[] = [
  { icon: 'scan-outline',         color: '#1f6b3a', bg: '#e3f1e7', text: 'Your face scan is used only to mark your attendance.' },
  { icon: 'eye-outline',          color: '#3b5bdb', bg: '#e8eefc', text: 'Only you and HR can see your salary and bank details.' },
  { icon: 'share-social-outline', color: '#9b4dca', bg: '#f3e8fc', text: 'We never sell your data to anyone.' },
];

const TERMS_SECTIONS: Section[] = [
  { title: 'Using the app',           sub: 'Who can use it and how',          body: 'This app is intended solely for registered contract employees of InOps Technologies and its client organisations. You may use the app only for its stated purposes: viewing your attendance, salary, and accessing EWA. Any misuse, tampering, or unauthorised access is strictly prohibited.' },
  { title: 'Attendance & face punch', sub: 'Rules for punching in and out',   body: 'You must only mark attendance for yourself using the face punch feature. Attempting to mark attendance for another employee, or allowing someone else to mark yours, constitutes a disciplinary offence and may result in termination of your contract.' },
  { title: 'Salary & EWA',            sub: 'Payslips, limits and deductions', body: 'EWA allows you to access a portion of your earned wages before your regular payday. The amount available depends on the days worked in the current cycle. Any amount drawn will be deducted from your salary at the end of the month. Transaction fees, if any, will be disclosed before you confirm a withdrawal.' },
  { title: 'Your account',            sub: 'Login, MPIN and security',        body: 'You are responsible for maintaining the confidentiality of your MPIN and OTP. Never share these with anyone, including HR personnel. If you suspect unauthorised access to your account, contact the HR helpdesk immediately to reset your credentials.' },
  { title: 'Changes to these terms',  sub: 'How you will be told',            body: 'InOps may update these terms at any time. When material changes are made, you will be notified through the app before the new terms take effect. Continued use of the app after the effective date constitutes acceptance of the revised terms.' },
];

const PRIVACY_SECTIONS: Section[] = [
  { title: 'What we collect',     sub: 'Profile, attendance and bank data', body: 'We collect your name, employee ID, date of birth, gender, Aadhaar and PAN numbers (last digits only), bank account details, face biometric data for attendance, and location data at the time of punch. We also collect device identifiers to maintain a secure session.' },
  { title: 'How we use it',       sub: 'Attendance, salary and EWA',        body: 'Your data is used to verify identity, record attendance, calculate salary, process EWA requests, and comply with statutory requirements such as PF, ESI, and payroll audits. We do not use your data for advertising or profiling.' },
  { title: 'Who can see it',      sub: 'HR, contractor and payroll',        body: 'Your information is accessible to your employer (InOps), the client contractor organisation, and their authorised payroll partners. Access is role-based and logged. We do not share your data with unaffiliated third parties.' },
  { title: 'How long we keep it', sub: 'Retention and deletion',            body: 'Employment-related records are retained for a minimum of 7 years as required by Indian labour and tax laws. Biometric data is deleted within 90 days of contract termination unless a legal hold is active. You may request a copy of your data at any time.' },
  { title: 'Your rights',         sub: 'View, correct or delete your data', body: 'Under the Digital Personal Data Protection Act 2023 and other applicable laws, you have the right to access, correct, and in certain cases erase your personal data. To exercise these rights, contact our Grievance Officer at the address below.' },
];

// ─── Components ───────────────────────────────────────────────────────────────

function KeyPoint({ point }: { point: Point }) {
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 10, padding: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
      <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: point.bg, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Ionicons name={point.icon} size={15} color={point.color} />
      </View>
      <Text style={{ flex: 1, fontSize: 13, color: '#1d2433', lineHeight: 19 }}>{point.text}</Text>
    </View>
  );
}

function AccordionRow({ section, index, open, onToggle, first }: {
  section: Section; index: number; open: boolean; onToggle: () => void; first?: boolean;
}) {
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: '#eceef2', backgroundColor: open ? '#fbfdfb' : '#fff' }}>
      <Pressable
        onPress={onToggle}
        style={({ pressed }) => ({
          flexDirection: 'row', alignItems: 'center', gap: 12,
          paddingVertical: 13, paddingHorizontal: 14,
          backgroundColor: pressed ? '#f5f7fa' : 'transparent',
          borderLeftWidth: open ? 3 : 0,
          borderLeftColor: '#1f6b3a',
        })}
      >
        <View style={{ width: 26, height: 26, borderRadius: 7, backgroundColor: open ? '#1f6b3a' : '#eef0f4', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: open ? '#fff' : '#5b6475' }}>{index + 1}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: '#1d2433' }}>{section.title}</Text>
          <Text style={{ fontSize: 12, color: '#6b7385', marginTop: 2 }}>{section.sub}</Text>
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }], flexShrink: 0 }}>
          <Ionicons name="chevron-down" size={16} color="#8a91a0" />
        </View>
      </Pressable>

      {open && (
        <View style={{ marginHorizontal: 14, marginBottom: 14, marginLeft: 52, paddingTop: 10, borderTopWidth: 1, borderTopStyle: 'dashed', borderTopColor: '#eceef2' }}>
          <Text style={{ fontSize: 13, lineHeight: 21, color: '#6b7385' }}>{section.body}</Text>
        </View>
      )}
    </View>
  );
}

function ContactRow({ officer, email }: { officer: string; email: string }) {
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: '#eceef2', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, paddingHorizontal: 14 }}>
      <View style={{ width: 26, height: 26, borderRadius: 7, backgroundColor: '#f3e8fc', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Ionicons name="chatbubble-outline" size={13} color="#9b4dca" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: '#1d2433' }}>Have a question?</Text>
        <Text style={{ fontSize: 12, color: '#6b7385', marginTop: 2 }}>Contact {officer}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#8a91a0" />
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

type TabKey = 'terms' | 'privacy';

export default function TermsPrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab]       = useState<TabKey>('terms');
  const [openIdx, setOpenIdx] = useState<number>(0);

  const isTerms  = tab === 'terms';
  const points   = isTerms ? TERMS_POINTS   : PRIVACY_POINTS;
  const sections = isTerms ? TERMS_SECTIONS : PRIVACY_SECTIONS;
  const readTime = isTerms ? '3 min read'   : '4 min read';
  const fullLabel = isTerms ? 'Full terms of use' : 'Full privacy policy';

  const switchTab = (t: TabKey) => { setTab(t); setOpenIdx(0); };

  return (
    <View style={{ flex: 1, backgroundColor: '#f1f3f6' }}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Navy header ── */}
      <View style={{ backgroundColor: '#0f1c2d', paddingTop: insets.top + 14, paddingBottom: 16, paddingHorizontal: 16 }}>
        {/* Title row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/settings' as any)} style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff' }}>Terms &amp; privacy</Text>
        </View>

        {/* Tab switcher */}
        <View style={{ flexDirection: 'row', backgroundColor: '#1a2d42', borderRadius: 10, padding: 4, marginTop: 14 }}>
          {(['terms', 'privacy'] as TabKey[]).map(t => (
            <Pressable
              key={t}
              onPress={() => switchTab(t)}
              style={{
                flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
                paddingVertical: 9, borderRadius: 7,
                backgroundColor: tab === t ? '#fff' : 'transparent',
              }}
            >
              <Ionicons
                name={t === 'terms' ? 'document-text-outline' : 'shield-outline'}
                size={13}
                color={tab === t ? '#0f1c2d' : '#c9d2e8'}
              />
              <Text style={{ fontSize: 13, fontWeight: '600', color: tab === t ? '#0f1c2d' : '#c9d2e8' }}>
                {t === 'terms' ? 'Terms of use' : 'Privacy'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Meta */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Ionicons name="calendar-outline" size={12} color="#c9d2e8" />
            <Text style={{ fontSize: 12, color: '#c9d2e8' }}>Updated {META.updated}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Ionicons name="time-outline" size={12} color="#c9d2e8" />
            <Text style={{ fontSize: 12, color: '#c9d2e8' }}>{readTime}</Text>
          </View>
        </View>
      </View>

      {/* ── Scrollable content ── */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Key points */}
        <Text style={{ fontSize: 13, fontWeight: '600', color: '#1d2433', marginTop: 16, marginBottom: 10, marginHorizontal: 2 }}>
          Key points
        </Text>
        <View style={{ gap: 8 }}>
          {points.map((p, i) => <KeyPoint key={i} point={p} />)}
        </View>

        {/* Full document accordion */}
        <Text style={{ fontSize: 13, fontWeight: '600', color: '#1d2433', marginTop: 20, marginBottom: 10, marginHorizontal: 2 }}>
          {fullLabel}
        </Text>
        <View style={{ backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
          {sections.map((s, i) => (
            <AccordionRow
              key={`${tab}-${i}`}
              section={s}
              index={i}
              open={openIdx === i}
              onToggle={() => setOpenIdx(prev => prev === i ? -1 : i)}
              first={i === 0}
            />
          ))}
          <ContactRow officer={META.grievanceOfficer} email={META.grievanceEmail} />
        </View>
      </ScrollView>

      {/* ── Sticky footer ── */}
      <View style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e3e6eb',
        paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16),
        flexDirection: 'row', alignItems: 'center', gap: 12,
      }}>
        {/* Accepted */}
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#e3f1e7', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Ionicons name="checkmark" size={12} color="#1f6b3a" />
          </View>
          <View>
            <Text style={{ fontSize: 13, fontWeight: '600', color: '#1d2433' }}>Accepted</Text>
            <Text style={{ fontSize: 12, color: '#6b7385' }}>on {META.acceptedOn}</Text>
          </View>
        </View>

        {/* Download PDF */}
        <Pressable
          onPress={() => {}}
          style={({ pressed }) => ({
            backgroundColor: pressed ? '#17532d' : '#1f6b3a',
            borderRadius: 9, paddingHorizontal: 14, paddingVertical: 11,
            flexDirection: 'row', alignItems: 'center', gap: 7,
          })}
        >
          <Ionicons name="download-outline" size={14} color="#fff" />
          <Text style={{ fontSize: 13, fontWeight: '600', color: '#fff' }}>Download PDF</Text>
        </Pressable>
      </View>
    </View>
  );
}
