import { useLocalSearchParams, useRouter } from "expo-router"
import React, { useMemo } from "react"
import { SelectEmployee } from "../../../../attendance/select-employee"
import { markShiftSubmitted } from "../refreshSignal"
import ShiftChangeFormPopup from "./ShiftChangeFormPopup"

const FORM = "/(tabs-lite)/applications/shift-change/applier/form"

/** Applying: choose whose shift to change first (one employee opens automatically), then the form. */
export default function ShiftChangeFormPage() {
  const router = useRouter()
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>()
  const initialValues = useMemo(() => ({ employeeID: employeeId ?? "" }), [employeeId])

  if (!employeeId) {
    return (
      <SelectEmployee
        destination={FORM}
        subtitle="Change shift for a team member"
        cta="Continue to shift change"
      />
    )
  }

  return (
    <ShiftChangeFormPopup
      isOpen={true}
      initialValues={initialValues}
      onClose={() => router.navigate("/(tabs-lite)/applications/shift-change/applier" as any)}
      onSubmit={() => { markShiftSubmitted() }}
    />
  )
}
