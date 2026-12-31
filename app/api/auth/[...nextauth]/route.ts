import { getAuthOptions } from "@/app/libs/NextAuth";
import NextAuth from "next-auth";
import type { NextRequest } from "next/server";

async function handler(
  request: NextRequest,
  context: { params: Promise<{ nextauth: string[] }> }
) {
  const authOptions = await getAuthOptions();

  return NextAuth(request, context, authOptions);
}

export { handler as GET, handler as POST };
