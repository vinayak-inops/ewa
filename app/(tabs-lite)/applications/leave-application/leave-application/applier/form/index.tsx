import { useRouter } from "expo-router"
import React from "react"
import { markLeaveSubmitted } from "../refreshSignal"
import NewTimeAwayFormModal from "./NewTimeAwayFormModal"

export default function LeaveFormPage() {
  const router = useRouter()

  return (
    <NewTimeAwayFormModal
      isOpen={true}
      onClose={() => router.navigate("/(tabs-lite)/applications/leave-application?application=leave&mode=applier" as any)}
      onSuccess={() => { markLeaveSubmitted() }}
    />
  )
}
