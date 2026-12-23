"use client";

import { useRouter } from "next/navigation";
import { useOnShow } from "@/lib/useOnShow";

/** For server-rendered screens: fetch fresh server data when the screen is shown again (see useOnShow). */
export function RefreshOnShow() {
  const router = useRouter();
  useOnShow(() => router.refresh());
  return null;
}
