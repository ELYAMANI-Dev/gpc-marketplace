"use server";

import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

const BUCKET = "account-screenshots";
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];

let _adminClient: ReturnType<typeof createSupabaseClient> | null = null;
function getAdminClient() {
  if (!_adminClient) {
    _adminClient = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return _adminClient;
}

export async function uploadScreenshots(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated", urls: [] };
  }

  const admin = getAdminClient();

  // Ensure bucket exists (idempotent) — requires service role
  const { error: bucketError } = await admin.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: MAX_FILE_SIZE,
    allowedMimeTypes: ALLOWED_TYPES,
  });
  // Ignore "already exists" error
  if (bucketError && !bucketError.message.includes("already exists")) {
    return { error: `Storage setup failed: ${bucketError.message}`, urls: [] };
  }

  const files = formData.getAll("screenshots") as File[];
  if (!files.length) {
    return { error: "No files provided", urls: [] };
  }

  if (files.length > 10) {
    return { error: "Maximum 10 screenshots allowed", urls: [] };
  }

  const urls: string[] = [];

  for (const file of files) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return { error: `Invalid file type: ${file.type}. Only PNG, JPEG, and WebP are allowed.`, urls: [] };
    }
    if (file.size > MAX_FILE_SIZE) {
      return { error: `File "${file.name}" exceeds 5 MB limit.`, urls: [] };
    }

    const ext = file.name.split(".").pop() || "png";
    const path = `${user.id}/${randomUUID()}.${ext}`;

    const { error } = await admin.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });

    if (error) {
      return { error: `Upload failed: ${error.message}`, urls: [] };
    }

    const { data: urlData } = admin.storage
      .from(BUCKET)
      .getPublicUrl(path);

    urls.push(urlData.publicUrl);
  }

  return { urls };
}
