import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

// Auth.js uses AUTH_URL/NEXTAUTH_URL to construct the OAuth callback URL.
// Ignore a stale localhost value in Vercel's production environment.
if (process.env.VERCEL === "1") {
  let productionUrl = "https://people-os-iota.vercel.app";
  try {
    const configuredUrl = process.env.AUTH_CANONICAL_URL ? new URL(process.env.AUTH_CANONICAL_URL) : null;
    if (configuredUrl?.protocol === "https:" && !["localhost", "127.0.0.1", "0.0.0.0"].includes(configuredUrl.hostname)) productionUrl = configuredUrl.origin;
  } catch { /* Keep the deployed PeopleOS domain as the safe default. */ }
  const authUrl = process.env.VERCEL_ENV === "production"
    ? productionUrl
    : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : productionUrl;
  process.env.AUTH_URL = authUrl;
  process.env.NEXTAUTH_URL = authUrl;
  process.env.NEXTAUTH_URL_INTERNAL = authUrl;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  pages: { signIn: "/signin" },
  trustHost: true,
  session: { strategy: "jwt" },
  callbacks: {
    signIn({ user }) {
      const allowedDomain = process.env.AUTH_ALLOWED_EMAIL_DOMAIN?.trim().toLowerCase();
      if (!allowedDomain) return true;
      return Boolean(user.email?.toLowerCase().endsWith(`@${allowedDomain}`));
    },
    authorized({ auth, request }) {
      if (request.nextUrl.pathname.startsWith("/signin")) return true;
      return Boolean(auth?.user);
    },
  },
});
