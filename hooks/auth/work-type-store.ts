import AsyncStorage from '@react-native-async-storage/async-storage';

// Intentionally NOT included in wipeSession() — this value survives
// logout and token expiry, and is only lost on a fresh app install.
const WORK_TYPE_KEY = 'ewa_work_type';

export type WorkType =
  | 'factory-workers'
  | 'construction-workers'
  | 'security-guard'
  | 'housekeeping'
  | 'office-and-admin-staff'
  | 'gig-worker'
  | 'default';

export async function getWorkType(): Promise<WorkType | null> {
  try {
    const value = await AsyncStorage.getItem(WORK_TYPE_KEY);
    return value as WorkType | null;
  } catch {
    return null;
  }
}

export async function setWorkType(type: WorkType): Promise<void> {
  try {
    await AsyncStorage.setItem(WORK_TYPE_KEY, type);
  } catch {
    // non-fatal
  }
}
