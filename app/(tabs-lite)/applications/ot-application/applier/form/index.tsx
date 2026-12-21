import { useRouter } from "expo-router"
import React from "react"
import OtFormPopup from "./ot-form-popup"

export default function OtFormPage() {
  const router = useRouter()

  return (
    <OtFormPopup
      onClose={() => router.back()}
      onSuccess={() => router.back()}
    />
  )
}
