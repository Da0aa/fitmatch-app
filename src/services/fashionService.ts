import { ApiResponse, Product } from "../types/fashion";

export interface ExploreOutfit {
  id: string;
  title: string;
  category: string;
  tags: string;
  imageUrl: string;
}

// ==========================================
// FUNGSI LAMA - TETAP DIPERTAHANKAN
// ==========================================

export const fetchFashionProducts = async (): Promise<Product[]> => {
  try {
    const response = await fetch(
      "https://dummyjson.com/products/category/womens-dresses",
    );

    if (!response.ok) {
      throw new Error("Gagal mengambil data dari server");
    }

    const data: ApiResponse = await response.json();
    return data.products;
  } catch (error) {
    throw new Error("Koneksi terputus, periksa internet kamu");
  }
};

// ==========================================
// KATEGORI PRODUK FASHION
// ==========================================

const FASHION_CATEGORIES: Record<string, string> = {
  "mens-shirts": "Streetwear",
  "womens-dresses": "Korean",
  tops: "Casual",
  "mens-shoes": "Streetwear",
  "womens-shoes": "Casual",
  "womens-bags": "Old Money",
  "womens-jewellery": "Coquette",
  "mens-watches": "Old Money",
  "womens-watches": "Old Money",
  sunglasses: "Y2K",
};

interface DummyProduct {
  id: number;
  title: string;
  category: string;
  thumbnail: string;
  images?: string[];
}

interface DummyResponse {
  products: DummyProduct[];
  total: number;
}

// ==========================================
// MENGAMBIL SELURUH PRODUK FASHION
// ==========================================

interface DummyProduct {
  id: number;
  title: string;
  category: string;
  thumbnail: string;
  images?: string[];
}

interface DummyResponse {
  products: DummyProduct[];
}

interface FakeStoreProduct {
  id: number;
  title: string;
  category: string;
  image: string;
}

const DUMMY_CATEGORY_MAP: Record<string, string> = {
  "mens-shirts": "Streetwear",
  "womens-dresses": "Korean",
  tops: "Casual",
  "mens-shoes": "Streetwear",
  "womens-shoes": "Casual",
  "womens-bags": "Old Money",
  "womens-jewellery": "Coquette",
  "mens-watches": "Old Money",
  "womens-watches": "Old Money",
  sunglasses: "Y2K",
};

const FAKE_CATEGORY_MAP: Record<string, string> = {
  "men's clothing": "Streetwear",
  "women's clothing": "Korean",
  jewelery: "Coquette",
};

export const fetchExploreOutfits = async (): Promise<ExploreOutfit[]> => {
  try {
    // Ambil katalog dari dua sumber secara bersamaan.
    const [dummyResult, fakeResult] = await Promise.allSettled([
      fetch("https://dummyjson.com/products?limit=0").then(async (res) => {
        if (!res.ok) throw new Error("DummyJSON gagal diakses");
        return (await res.json()) as DummyResponse;
      }),

      fetch("https://fakestoreapi.com/products").then(async (res) => {
        if (!res.ok) throw new Error("FakeStoreAPI gagal diakses");
        return (await res.json()) as FakeStoreProduct[];
      }),
    ]);

    const products: ExploreOutfit[] = [];

    // Sumber pertama: DummyJSON
    if (dummyResult.status === "fulfilled") {
      dummyResult.value.products.forEach((item) => {
        const category = DUMMY_CATEGORY_MAP[item.category];
        const imageUrl = item.thumbnail || item.images?.[0];

        if (!category || !imageUrl) return;

        products.push({
          id: `dummy-${item.id}`,
          title: item.title,
          category,
          tags: item.category.replace(/-/g, " "),
          imageUrl,
        });
      });
    }

    // Sumber kedua: FakeStoreAPI
    if (fakeResult.status === "fulfilled") {
      fakeResult.value.forEach((item) => {
        const category = FAKE_CATEGORY_MAP[item.category];

        if (!category || !item.image) return;

        products.push({
          id: `fake-${item.id}`,
          title: item.title,
          category,
          tags: item.category,
          imageUrl: item.image,
        });
      });
    }

    if (products.length === 0) {
      throw new Error("Tidak ada produk fashion yang berhasil dimuat.");
    }

    // Acak urutan produk tanpa menghilangkan produk.
    for (let i = products.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [products[i], products[j]] = [products[j], products[i]];
    }

    console.log("Total produk Explore:", products.length);

    return products;
  } catch (error) {
    console.error("Error fetchExploreOutfits:", error);
    throw error;
  }
};
