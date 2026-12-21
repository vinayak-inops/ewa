import { useRouter } from "expo-router"
import React from "react"
import { markShiftSubmitted } from "../refreshSignal"
import ShiftChangeFormPopup from "./ShiftChangeFormPopup"

export default function ShiftChangeFormPage() {
  const router = useRouter()

  return (
    <ShiftChangeFormPopup
      isOpen={true}
      onClose={() => router.navigate("/(tabs-lite)/applications/shift-change/applier" as any)}
      onSubmit={() => { markShiftSubmitted() }}
    />
  )
}
