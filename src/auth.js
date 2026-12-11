import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  pages: { signIn: "/signin" },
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
