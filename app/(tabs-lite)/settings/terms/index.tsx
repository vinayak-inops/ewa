import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const META = {
  updated:    '1 Jan 2025',
  acceptedOn: '15 Nov 2023',
  grievanceOfficer: 'HR Officer',
  grievanceEmail:   'grievance@inops.tech',
};

type Point = { icon: React.ComponentProps<typeof Ionicons>['name']; text: string };
type Section = { title: string; sub: string; body: string };

const TERMS_POINTS: Point[] = [
  { icon: 'lock-closed-outline', text: 'This app is only for you. Never share your MPIN or OTP.' },
  { icon: 'scan-outline',        text: 'Punch in and out yourself. Punching for others is not allowed.' },
  { icon: 'wallet-outline',      text: 'Wage advance (EWA) comes from salary you have already earned.' },
];

const PRIVACY_POINTS: Point[] = [
  { icon: 'scan-outline',         text: 'Your face scan is used only to mark your attendance.' },
  { icon: 'eye-outline',          text: 'Only you and HR can see your salary and bank details.' },
  { icon: 'share-social-outline', text: 'We never sell your data to anyone.' },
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

function KeyPoint({ point }: { point: Point }) {
  return (
    <View className="bg-white rounded-[10px] p-3 px-[14px] flex-row items-center gap-3 border border-[#e7e9ee]">
      <View className="w-[30px] h-[30px] rounded-[8px] bg-[#e7f4ec] items-center justify-center shrink-0">
        <Ionicons name={point.icon} size={15} color="#1e7a4c" />
      </View>
      <Text className="flex-1 text-[13px] text-[#1d2433] leading-[19px]">{point.text}</Text>
    </View>
  );
}

function AccordionRow({ section, index, open, onToggle, first }: {
  section: Section; index: number; open: boolean; onToggle: () => void; first?: boolean;
}) {
  return (
    <View className={`${open ? 'bg-[#fbfdfb]' : 'bg-white'}${first ? '' : ' border-t border-[#eceef2]'}`}>
      <Pressable
        onPress={onToggle}
        className={`flex-row items-center gap-3 py-[13px] px-[14px] active:bg-[#f8fafb]${open ? ' border-l-[3px] border-l-[#1e7a4c]' : ''}`}
      >
        <View className={`w-[26px] h-[26px] rounded-[7px] items-center justify-center shrink-0 ${open ? 'bg-[#1e7a4c]' : 'bg-[#f4f6f8]'}`}>
          <Text className={`text-[12px] font-bold ${open ? 'text-white' : 'text-[#5b6475]'}`}>{index + 1}</Text>
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-[14px] font-semibold text-[#1d2433]">{section.title}</Text>
          <Text className="text-[12px] text-[#6b7385] mt-[2px]">{section.sub}</Text>
        </View>
        <View className={`shrink-0 ${open ? 'rotate-180' : 'rotate-0'}`}>
          <Ionicons name="chevron-down" size={16} color="#9aa1ab" />
        </View>
      </Pressable>

      {open && (
        <View className="mx-[14px] mb-[14px] ml-[52px] pt-[10px] border-t border-dashed border-[#eceef2]">
          <Text className="text-[13px] leading-[21px] text-[#6b7385]">{section.body}</Text>
        </View>
      )}
    </View>
  );
}

function ContactRow({ officer }: { officer: string }) {
  return (
    <View className="border-t border-[#eceef2] flex-row items-center gap-3 p-[13px] px-[14px]">
      <View className="w-[26px] h-[26px] rounded-[7px] bg-[#e7f4ec] items-center justify-center shrink-0">
        <Ionicons name="chatbubble-outline" size={13} color="#1e7a4c" />
      </View>
      <View className="flex-1">
        <Text className="text-[14px] font-semibold text-[#1d2433]">Have a question?</Text>
        <Text className="text-[12px] text-[#6b7385] mt-[2px]">Contact {officer}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#9aa1ab" />
    </View>
  );
}

type TabKey = 'terms' | 'privacy';

export default function TermsPrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab]         = useState<TabKey>('terms');
  const [openIdx, setOpenIdx] = useState<number>(0);

  const isTerms  = tab === 'terms';
  const points   = isTerms ? TERMS_POINTS   : PRIVACY_POINTS;
  const sections = isTerms ? TERMS_SECTIONS : PRIVACY_SECTIONS;
  const readTime = isTerms ? '3 min read'   : '4 min read';
  const fullLabel = isTerms ? 'Full terms of use' : 'Full privacy policy';

  const switchTab = (t: TabKey) => { setTab(t); setOpenIdx(0); };

  return (
    <View className="flex-1 bg-[#f4f6f8]">
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Navy header ── */}
      <View
        className="bg-[#0f1c2d] pb-4 px-4"
        style={{ paddingTop: insets.top + 14 }}
      >
        {/* Title row */}
        <View className="flex-row items-center gap-3">
          <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/settings' as any)} className="p-1">
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>
          <Text className="text-[16px] font-semibold text-white">Terms &amp; privacy</Text>
        </View>

        {/* Tab switcher */}
        <View className="flex-row bg-[#1a2d42] rounded-[10px] p-1 mt-[14px]">
          {(['terms', 'privacy'] as TabKey[]).map(t => (
            <Pressable
              key={t}
              onPress={() => switchTab(t)}
              className={`flex-1 flex-row items-center justify-center gap-[6px] py-[9px] rounded-[7px] ${tab === t ? 'bg-white' : 'bg-transparent'}`}
            >
              <Ionicons
                name={t === 'terms' ? 'document-text-outline' : 'shield-outline'}
                size={13}
                color={tab === t ? '#0f1c2d' : '#c8d2e0'}
              />
              <Text className={`text-[13px] font-semibold ${tab === t ? 'text-[#0f1c2d]' : 'text-[#c8d2e0]'}`}>
                {t === 'terms' ? 'Terms of use' : 'Privacy'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Meta */}
        <View className="flex-row justify-center gap-[14px] mt-3">
          <View className="flex-row items-center gap-[5px]">
            <Ionicons name="calendar-outline" size={12} color="#a3b4cc" />
            <Text className="text-[12px] text-[#a3b4cc]">Updated {META.updated}</Text>
          </View>
          <View className="flex-row items-center gap-[5px]">
            <Ionicons name="time-outline" size={12} color="#a3b4cc" />
            <Text className="text-[12px] text-[#a3b4cc]">{readTime}</Text>
          </View>
        </View>
      </View>

      {/* ── Scrollable content ── */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mt-4 mb-[10px] mx-[2px]">
          Key points
        </Text>
        <View className="gap-2">
          {points.map((p, i) => <KeyPoint key={i} point={p} />)}
        </View>

        <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mt-5 mb-[10px] mx-[2px]">
          {fullLabel}
        </Text>
        <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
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
          <ContactRow officer={META.grievanceOfficer} />
        </View>
      </ScrollView>

      {/* ── Sticky footer ── */}
      <View
        className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7e9ee] px-4 pt-3 flex-row items-center gap-3"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        <View className="flex-1 flex-row items-center gap-2">
          <View className="w-[22px] h-[22px] rounded-full bg-[#e7f4ec] items-center justify-center shrink-0">
            <Ionicons name="checkmark" size={12} color="#1e7a4c" />
          </View>
          <View>
            <Text className="text-[13px] font-semibold text-[#1d2433]">Accepted</Text>
            <Text className="text-[12px] text-[#6b7385]">on {META.acceptedOn}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => {}}
          className="bg-[#1e7a4c] rounded-[9px] px-[14px] py-[11px] flex-row items-center gap-[7px] active:opacity-90"
        >
          <Ionicons name="download-outline" size={14} color="#fff" />
          <Text className="text-[13px] font-semibold text-white">Download PDF</Text>
        </Pressable>
      </View>
    </View>
  );
}
