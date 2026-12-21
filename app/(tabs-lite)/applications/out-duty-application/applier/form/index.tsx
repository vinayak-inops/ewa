import { useRouter } from "expo-router"
import React from "react"
import OutDutyFormPopup from "./out-duty-form-popup"

export default function OutDutyFormPage() {
  const router = useRouter()

  return (
    <OutDutyFormPopup
      onClose={() => router.back()}
      onSuccess={() => router.back()}
    />
  )
}
