import { SelectEmployee } from './select-employee';

/** The attendance tab always opens on the employee picker; Month trends opens after a choice. */
export default function AttendanceIndex() {
  return <SelectEmployee forMonth />;
}
