import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectedEmployeeProvider } from "@/hooks/selected-employee"
import { SelectEmployee } from "../../../../attendance/select-employee"
import { markWfhSubmitted } from "../refreshSignal"
import WfhFormPopup from "./wfh-form-popup"

const FORM = "/(tabs-lite)/applications/wfh-application/applier/form"

/** Applying: choose whose work from home it is first (one employee opens automatically), then the form. */
export default function WfhFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Apply work from home for a team member"
        cta="Continue to work from home"
      />
    )
  }

  return (
    <SelectedEmployeeProvider value={employeeId}>
      <WfhFormPopup
        onClose={() => router.navigate("/(tabs-lite)/applications/wfh-application/applier" as any)}
        onSuccess={() => { markWfhSubmitted() }}
      />
    </SelectedEmployeeProvider>
  )
}
