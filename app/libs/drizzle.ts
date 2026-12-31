import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GetParameterCommand, SSMClient } from "@aws-sdk/client-ssm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2";

async function getDatabaseUrl() {
  // Use the local environment variable when available.
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  if (process.env.NODE_ENV !== "production") {
    throw new Error("Set DATABASE_URL in your local .env file.");
  }

  const ssm = new SSMClient({ region: "us-west-1" });

  try {
    const { Parameter } = await ssm.send(
      new GetParameterCommand({
        Name: "/messenger/production/DATABASE_URL",
        WithDecryption: true,
      })
    );

    if (!Parameter?.Value) {
      throw new Error("Database parameter is empty.");
    }

    return Parameter.Value;
  } finally {
    ssm.destroy();
  }
}

async function createDatabase() {
  const uri = await getDatabaseUrl();

  if (!uri.startsWith("mysql://") || !URL.canParse(uri)) {
    throw new Error("Invalid MySQL connection URL.");
  }

  const pool = mysql.createPool({
    uri,
    ssl: {
      ca: readFileSync(join(process.cwd(), "certs", "ca.pem")),
      rejectUnauthorized: true,
      verifyIdentity: true,
      minVersion: "TLSv1.2",
    },
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    idleTimeout: 60000,
  });

  process.once("SIGTERM", () => pool.end());
  process.once("SIGINT", () => pool.end());

  return drizzle(pool);
}

declare global {
  var messengerDb: ReturnType<typeof createDatabase> | undefined;
}

export default function getDb() {
  return (globalThis.messengerDb ??= createDatabase().catch((error) => {
    globalThis.messengerDb = undefined;
    throw error;
  }));
}

export {
  ConversationTable,
  MessageTable,
  UserConversationsTable,
  UserTable,
} from "@/db/schema";
