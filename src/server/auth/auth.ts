import NextAuth from "next-auth";
import { getPrisma } from "../prisma";
import { buildAuthConfig } from "./auth-config";

/** Auth.js instance. The config is built per request, so nothing touches env or the DB at import. */
export const { handlers, auth, signIn, signOut } = NextAuth(() => buildAuthConfig(getPrisma()));
