"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Landing } from "@/components/landing";
import { useAccount } from "@/lib/pollar/useAccount";

export default function HomeView() {
  const { isAuthenticated } = useAccount();
  const router = useRouter();
  useEffect(() => {
    if (isAuthenticated) router.replace("/products");
  }, [isAuthenticated, router]);
  return <Landing onSignIn={() => router.push("/signin")} />;
}
