import { DrizzleAdapter } from "@auth/drizzle-adapter";
import NextAuth, { type DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";
import { getDb } from "@/server/db";
import { accounts, sessions, users, verificationTokens, type AdminRole } from "@/server/db/schema";
import { checkAllowed, getRole } from "@/server/services/admins";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      /** Null when the user has been removed from the allowlist since signing in. */
      role: AdminRole | null;
    } & DefaultSession["user"];
  }
}

const DAY = 24 * 60 * 60;

/**
 * Auth.js v5: Google only, database sessions in Neon, sign-in limited to the
 * admin allowlist (ADR 0004). Reads AUTH_SECRET, AUTH_GOOGLE_ID,
 * AUTH_GOOGLE_SECRET and OWNER_EMAIL from the environment at request time.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const db = getDb();
  return {
    adapter: DrizzleAdapter(db, {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
    }),
    providers: [
      Google({
        // We only need to know who signed in: don't store Google's tokens.
        account: () => ({}),
      }),
    ],
    session: { strategy: "database", maxAge: 7 * DAY, updateAge: DAY },
    trustHost: true,
    pages: { signIn: "/admin/sign-in", error: "/admin/sign-in" },
    callbacks: {
      async signIn({ account, profile }) {
        if (account?.provider !== "google" || profile?.email_verified !== true) return false;
        const decision = await checkAllowed({ db, bootstrapOwnerEmail: process.env.OWNER_EMAIL }, profile.email);
        return decision.allowed;
      },
      async session({ session, user }) {
        return { ...session, user: { ...session.user, id: user.id, role: await getRole({ db }, user.email) } };
      },
    },
  };
});
