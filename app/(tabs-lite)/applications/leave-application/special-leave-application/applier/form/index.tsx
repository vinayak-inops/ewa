import { useRouter } from "expo-router"
import React from "react"
import { markSpecialLeaveSubmitted } from "../refreshSignal"
import SpecialLeaveFormPopup from "./SpecialLeaveFormPopup"

export default function SpecialLeaveFormPage() {
  const router = useRouter()

  return (
    <SpecialLeaveFormPopup
      isOpen={true}
      onClose={() => router.navigate("/(tabs-lite)/applications/leave-application?application=special&mode=applier" as any)}
      onSuccess={() => { markSpecialLeaveSubmitted() }}
    />
  )
}
