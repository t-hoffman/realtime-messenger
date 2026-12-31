import bcrypt from "bcrypt";
import getDb, { UserTable } from "@/app/libs/drizzle";
import { eq } from "drizzle-orm";
import { DrizzleAdapter } from "@auth/drizzle-adapter";

import { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GithubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import FacebookProvider from "next-auth/providers/facebook";

export async function getAuthOptions(): Promise<AuthOptions> {
  const db = await getDb();

  return {
    adapter: DrizzleAdapter(db),
    providers: [
      GithubProvider({
        clientId: process.env.NEXT_PUBLIC_GITHUB_ID as string,
        clientSecret: process.env.NEXT_PUBLIC_GITHUB_SECRET as string,
      }),
      GoogleProvider({
        clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID as string,
        clientSecret: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET as string,
      }),
      FacebookProvider({
        clientId: process.env.NEXT_PUBLIC_AUTH_FACEBOOK_ID as string,
        clientSecret: process.env.NEXT_PUBLIC_AUTH_FACEBOOK_SECRET as string,
      }),
      CredentialsProvider({
        name: "credentials",
        credentials: {
          email: { label: "email", type: "text" },
          password: { label: "password", type: "password" },
        },
        async authorize(credentials, req) {
          if (!credentials?.email || !credentials?.password) {
            throw new Error("Invalid credentials");
          }

          const [user] = await db
            .select()
            .from(UserTable)
            .where(eq(UserTable.email, credentials.email))
            .limit(1);

          if (!user || !user?.password) {
            throw new Error("Invalid credentials");
          }

          const isCorrectPassword = await bcrypt.compare(
            credentials.password,
            user.password
          );

          if (!isCorrectPassword) {
            throw new Error("Invalid credentials");
          }

          return user;
        },
      }),
    ],
    callbacks: {
      async session({ session, token }) {
        if (session?.user) {
          session.user.id = token.sub;
        }

        return session;
      },
    },
    debug: process.env.NODE_ENV === "development",
    session: {
      strategy: "jwt",
    },
    secret: process.env.NEXTAUTH_SECRET,
  };
}
