import { registerMember } from "./member-directory";
import type { NextAuthOptions } from "next-auth";
import type { OAuthConfig } from "next-auth/providers/oauth";
import Google from "next-auth/providers/google";
import Kakao from "next-auth/providers/kakao";
import Naver from "next-auth/providers/naver";

type InstagramProfile = { id: string; username: string };

function instagram(clientId: string, clientSecret: string): OAuthConfig<InstagramProfile> {
  return {
    id: "instagram",
    name: "Instagram",
    type: "oauth",
    clientId,
    clientSecret,
    authorization: {
      url: "https://www.instagram.com/oauth/authorize",
      params: { scope: "instagram_business_basic", response_type: "code" },
    },
    token: "https://api.instagram.com/oauth/access_token",
    client: { token_endpoint_auth_method: "client_secret_post" },
    checks: ["state"],
    userinfo: {
      url: "https://graph.instagram.com/me",
      async request({ tokens }) {
        const response = await fetch("https://graph.instagram.com/me?fields=id,username", {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Instagram profile request failed");
        const profile = await response.json() as InstagramProfile;
        if (typeof profile.id !== "string" || !profile.username) throw new Error("Invalid Instagram profile");
        return { ...profile, sub: profile.id };
      },
    },
    profile: ({ id, username }) => ({ id, name: username, email: null, image: null }),
  };
}

function configuredProviders(): NextAuthOptions["providers"] {
  const providers: NextAuthOptions["providers"] = [];
  const env = process.env;
  if (env.KAKAO_CLIENT_ID && env.KAKAO_CLIENT_SECRET) {
    providers.push(Kakao({ clientId: env.KAKAO_CLIENT_ID, clientSecret: env.KAKAO_CLIENT_SECRET, checks: ["state"] }));
  }
  if (env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET) {
    providers.push(Naver({ clientId: env.NAVER_CLIENT_ID, clientSecret: env.NAVER_CLIENT_SECRET, client: { token_endpoint_auth_method: "client_secret_post" } }));
  }
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    providers.push(Google({clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET}));
  }
  if (env.INSTAGRAM_CLIENT_ID && env.INSTAGRAM_CLIENT_SECRET) {
    providers.push(instagram(env.INSTAGRAM_CLIENT_ID, env.INSTAGRAM_CLIENT_SECRET));
  }
  return providers;
}

export const authOptions: NextAuthOptions = {
  get providers() { return configuredProviders(); },

  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login", signOut: "/logout" },
  callbacks: {
    async jwt({ token, account }) {
      if (account) token.sub = `${account.provider}:${account.providerAccountId}`;
      if (token.sub && (account || !token.memberRecorded)) {
        await registerMember(token.sub, account?.provider ?? token.sub.split(":")[0], token.name || "회원");
        token.memberRecorded = true;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
};
