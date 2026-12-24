import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

import { useSelectedEmployeeId } from '@/hooks/selected-employee';

/** Logged-in employee's name / ID / location, from the same profile API the application forms use. */
export function useEmployeeProfile() {
  const employeeId = useSelectedEmployeeId();
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? '';

  const { data: profile } = useGetRequest<Record<string, any>>({
    url: 'employeeDetails/profile',
    method: 'POST',
    attendance: false,
    data: { employeeID: employeeId, tenantCode, organizationCode: tenantCode, isActive: true },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  });

  const name = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(' ');
  const location = profile?.deployment?.location?.locationName || '';
  return { employeeId, name: name || employeeId || 'Loading...', location };
}
