"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAccount } from "./SessionGate";
import { loginHref } from "@/lib/accessRoutes";

export function HomeLink({ className }: { className?: string }) {
  const { user } = useAccount();
  return (
    <Link href={user ? "/dashboard" : "/"} className={className}>
      <ArrowLeft size={16} aria-hidden="true" />
      {user ? "Mi Centro" : "Volver al inicio"}
    </Link>
  );
}

export function AccountLink({ href, children, className }: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  const { status } = useAccount();
  return <Link href={status === "guest" ? loginHref(href) : href} className={className}>{children}</Link>;
}
