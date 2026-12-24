import postgres from "postgres";

export async function database(max=1) {
  const password = process.env.SUPABASE_DB_PASSWORD;
  if (!password) throw new Error("Missing database password");
  const response = await fetch("https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt", {redirect:"error",signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error("Supabase CA download failed " + response.status);
  const ca = await response.text();
  if (!ca.includes("BEGIN CERTIFICATE")) throw Error("Invalid Supabase CA");
  return postgres({
    host: "aws-0-ap-southeast-1.pooler.supabase.com",
    port: 6543,
    database: "postgres",
    username: "postgres.nrkxmgfcbgmzikjwfcqu",
    password,
    ssl: { ca, rejectUnauthorized: true },
    prepare: false,
    max,
    connect_timeout: 12,
    idle_timeout: 15,
  });
}
