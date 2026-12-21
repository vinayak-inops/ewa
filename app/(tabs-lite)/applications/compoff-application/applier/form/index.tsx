import { useRouter } from "expo-router"
import React from "react"
import CompoffFormPopup from "./compoff-form-popup"

export default function CompoffFormPage() {
  const router = useRouter()

  return (
    <CompoffFormPopup
      onClose={() => router.back()}
      onSuccess={() => router.back()}
    />
  )
}
