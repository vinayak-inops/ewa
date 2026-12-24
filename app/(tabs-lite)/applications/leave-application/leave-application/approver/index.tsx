import { Redirect } from "expo-router"

/** /leave-application/leave-application/approver → the leave page in approver mode. */
export default function LeaveApproverIndex() {
  return <Redirect href={"/(tabs-lite)/applications/leave-application?application=leave&mode=approver" as any} />
}
