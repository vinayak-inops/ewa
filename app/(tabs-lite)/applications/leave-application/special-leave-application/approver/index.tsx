import { Redirect } from "expo-router"

/** /special-leave-application/approver → the special leave page in approver mode. */
export default function SpecialLeaveApproverIndex() {
  return <Redirect href={"/(tabs-lite)/applications/leave-application?application=special&mode=approver" as any} />
}
