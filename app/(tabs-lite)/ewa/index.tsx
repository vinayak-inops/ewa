import { getWorkType, WorkType } from '@/hooks/auth/work-type-store';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { CwScreen } from './_components/construction-workers/CwScreen';
import { EwaScreenContent } from './_components/default/EwaScreenContent';
import { FactoryWorkerScreen } from './_components/factory-workers/FactoryWorkerScreen';
import { GigWorkerScreen } from './_components/gig-worker/GigWorkerScreen';
import { HousekeepingScreen } from './_components/housekeeping/HousekeepingScreen';
import { OaScreen } from './_components/office-and-admin-staff/OaScreen';
import { SecurityGuardScreen } from './_components/security-guard/SecurityGuardScreen';

const SCREENS: Record<WorkType, React.ComponentType> = {
  'factory-workers':       FactoryWorkerScreen,
  'construction-workers':  CwScreen,
  'security-guard':        SecurityGuardScreen,
  'housekeeping':          HousekeepingScreen,
  'office-and-admin-staff': OaScreen,
  'gig-worker':            GigWorkerScreen,
  'default':               EwaScreenContent,
};

export default function EwaIndex() {
  const [workType, setWorkType] = useState<WorkType | null>(null);

  useEffect(() => {
    getWorkType().then((t) => setWorkType(t ?? 'default'));
  }, []);

  if (!workType) return <View className="flex-1 bg-white" />;

  const Screen = SCREENS[workType];
  return <Screen />;
}
