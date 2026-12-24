import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { SelectEmployee } from "../../../../attendance/select-employee"
import { markPunchSubmitted } from "../refreshSignal"
import PunchFormPopup from "./punch-form-popup"

const FORM = "/(tabs-lite)/applications/punch-application/applier/form"

/** Applying: choose whose punch it is first (one employee opens automatically), then the form. */
export default function PunchFormPage() {
  const router = useRouter()
  const { employeeId, date } = useLocalSearchParams<{ employeeId?: string; date?: string }>()

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Apply punch for a team member"
        cta="Continue to punch"
      />
    )
  }

  return (
    <PunchFormPopup
      onClose={() => router.navigate("/(tabs-lite)/applications/punch-application/applier" as any)}
      prefillEmployeeId={employeeId}
      prefillDate={date ?? ""}
      onSuccess={() => { markPunchSubmitted() }}
    />
  )
}
