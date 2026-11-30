import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const LINK_CODE_TTL_MINUTES = 10;
const BOT_USERNAME = "pershq_bot";

async function currentUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return error || !user ? null : user;
}

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("telegram_links")
    .select("linked_at")
    .eq("user_id", user.id)
    .not("telegram_user_id", "is", null)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load Telegram status." }, { status: 500 });

  return NextResponse.json({ linked: Boolean(data), linked_at: data?.linked_at ?? null });
}

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const code = randomBytes(32).toString("base64url");
  const codeHash = createHash("sha256").update(code).digest("hex");
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MINUTES * 60 * 1000).toISOString();
  const admin = createAdminClient();

  const { error } = await admin
    .from("telegram_links")
    .upsert({
      user_id: user.id,
      link_code_hash: codeHash,
      link_code_expires_at: expiresAt,
    }, { onConflict: "user_id" });

  if (error) {
    console.error("Telegram link code creation failed:", error.message);
    return NextResponse.json({ error: "Could not generate Telegram link code." }, { status: 500 });
  }

  return NextResponse.json({
    telegram_url: `https://t.me/${BOT_USERNAME}?start=${code}`,
    expires_at: expiresAt,
  });
}

export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { error } = await admin.from("telegram_links").delete().eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Could not disconnect Telegram." }, { status: 500 });
  return NextResponse.json({ success: true });
}
