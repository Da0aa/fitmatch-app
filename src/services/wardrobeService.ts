import { supabase } from "../lib/supabase";

const BUCKET_NAME = "wardrobe";

export interface WardrobeItem {
  id: string;
  name: string;
  category: string;
  imageUri: string;
}

// Upload gambar ke Supabase Storage
const uploadWardrobeImage = async (uri: string, userId: string) => {
  // Jika gambar sudah berupa URL permanen, tidak perlu upload ulang.
  if (uri.startsWith("http://") || uri.startsWith("https://")) {
    return uri;
  }

  const response = await fetch(uri);

  if (!response.ok) {
    throw new Error("Gagal membaca file gambar.");
  }

  const imageBlob = await response.blob();

  const detectedType = imageBlob.type?.toLowerCase() || "";

  let contentType = detectedType;

  if (!contentType.startsWith("image/")) {
    contentType = "image/jpeg";
  }

  const normalizedBlob = new Blob([imageBlob], {
    type: contentType,
  });

  console.log("URI gambar:", uri);
  console.log("MIME asli:", imageBlob.type);
  console.log("MIME upload:", normalizedBlob.type);
  console.log("Ukuran gambar:", normalizedBlob.size);

  const extension =
    contentType === "image/png"
      ? "png"
      : contentType === "image/webp"
        ? "webp"
        : "jpg";

  const filePath = `${userId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, normalizedBlob, {
      contentType,
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);

  return data.publicUrl;
};

// Mengambil data wardrobe
export const fetchWardrobeFromCloud = async (): Promise<WardrobeItem[]> => {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("User tidak ditemukan");

  const { data, error } = await supabase
    .from("wardrobe_items")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    imageUri: item.image_url,
  }));
};

// Menambahkan pakaian
export const addWardrobeToCloud = async (item: Omit<WardrobeItem, "id">) => {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("User tidak ditemukan");

  const permanentImageUrl = await uploadWardrobeImage(item.imageUri, user.id);

  const { data, error } = await supabase
    .from("wardrobe_items")
    .insert({
      user_id: user.id,
      name: item.name,
      category: item.category,
      image_url: permanentImageUrl,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
};

// Menghapus pakaian
export const deleteWardrobeFromCloud = async (id: string) => {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("User tidak ditemukan");

  const { error } = await supabase
    .from("wardrobe_items")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw error;
};

// Memperbarui pakaian
export const updateWardrobeInCloud = async (
  id: string,
  item: Omit<WardrobeItem, "id">,
) => {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("User tidak ditemukan");

  const permanentImageUrl = await uploadWardrobeImage(item.imageUri, user.id);

  const { data, error } = await supabase
    .from("wardrobe_items")
    .update({
      name: item.name,
      category: item.category,
      image_url: permanentImageUrl,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) throw error;

  return data;
};
