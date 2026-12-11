"use client";

import { useEffect } from "react";
import { signOut } from "next-auth/react";

export default function SignOutPage() {
  useEffect(() => { signOut({ redirectTo: "/signin" }); }, []);
  return <main className="signin-page"><section className="signin-card"><h1>Signing out…</h1></section></main>;
}
