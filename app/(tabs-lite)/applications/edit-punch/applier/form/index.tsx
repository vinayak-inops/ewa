import { useRouter } from "expo-router"
import React from "react"
import { markEditPunchSubmitted } from "../refreshSignal"
import AttendancePunchPanel from "./AttendancePunchPanel"

export default function EditPunchFormPage() {
  const router = useRouter()

  return (
    <AttendancePunchPanel
      onClose={() => router.navigate("/(tabs-lite)/applications/edit-punch/applier" as any)}
      onSuccess={() => { markEditPunchSubmitted(); router.navigate("/(tabs-lite)/applications/edit-punch/applier" as any) }}
    />
  )
}
