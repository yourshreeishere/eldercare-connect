import { supabase } from "./supabase";

export const MEMORY_BUCKET = "memory-photos";

export async function attachPhotoUrls(rows) {
    if (rows.length === 0) {
        return [];
    }

    const { data, error } = await supabase.storage
        .from(MEMORY_BUCKET)
        .createSignedUrls(
            rows.map((row) => row.photo_path),
            3600
        );

    const urlByPath = {};
    if (!error && data) {
        data.forEach((item) => {
            if (item.signedUrl) {
                urlByPath[item.path] = item.signedUrl;
            }
        });
    }

    return rows.map((row) => ({ ...row, photoUrl: urlByPath[row.photo_path] || null }));
}