import { Redirect } from "expo-router"

export default function CompoffApplicationIndex() {
  return <Redirect href={"/(tabs-lite)/applications/compoff-application/applier" as any} />
}
