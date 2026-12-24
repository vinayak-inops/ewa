import { createContext, useContext } from 'react';
import { useSelector } from 'react-redux';

import { RootState } from '@/store';

/** Employee picked on the select-employee screen; falls back to the logged-in employee. */
const SelectedEmployeeContext = createContext<string | undefined>(undefined);

export const SelectedEmployeeProvider = SelectedEmployeeContext.Provider;

export function useSelectedEmployeeId(): string {
  const picked = useContext(SelectedEmployeeContext);
  const own = useSelector((s: RootState) => s.role.employeeId) ?? '';
  return picked || own;
}
