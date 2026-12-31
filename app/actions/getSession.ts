import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/app/libs/NextAuth";

export default async function getSession() {
  const authOptions = await getAuthOptions();

  return getServerSession(authOptions);
}
