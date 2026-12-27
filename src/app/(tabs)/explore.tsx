import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

// Import fungsi API yang sudah kita buat
import {
  ExploreOutfit,
  fetchExploreOutfits,
} from "../../services/fashionService";

const CATEGORIES = [
  { id: "All", label: "Semua", icon: "tshirt-crew-outline" },
  { id: "Streetwear", label: "Streetwear", icon: "star-outline" },
  { id: "Korean", label: "Korean", icon: "heart-outline" },
  { id: "Casual", label: "Casual", icon: "emoticon-happy-outline" },
  { id: "Y2K", label: "Y2K", icon: "lightning-bolt-outline" },
  { id: "Old Money", label: "Old Money", icon: "crown-outline" },
  { id: "Coquette", label: "Coquette", icon: "flower-outline" },
  { id: "Favorites", label: "♥ Favorit", icon: "heart" },
];

const ITEMS_PER_PAGE = 6;

const shuffleOutfits = (items: ExploreOutfit[]) => {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
};

export default function ExploreScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();

  const isSmallScreen = width < 600;

  const horizontalPadding = isSmallScreen ? 16 : 24;
  const columnGap = isSmallScreen ? 12 : 20;

  // HP: 2 kolom, tablet: 3 kolom, desktop lebar: 4 kolom
  const numColumns = width >= 1200 ? 4 : width >= 768 ? 3 : 2;

  const calculatedCardWidth =
    (width - horizontalPadding * 2 - columnGap * (numColumns - 1)) / numColumns;

  // Batasi lebar kartu agar tidak terlalu lebar di monitor besar
  const cardWidth = Math.min(calculatedCardWidth, 320);

  const imageHeight = width < 600 ? 160 : width < 900 ? 190 : 220;
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // STATE UNTUK API
  const [apiData, setApiData] = useState<ExploreOutfit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // STATE UI
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<"success" | "error" | "warning">(
    "warning",
  );

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);

    const lowerTitle = title.toLowerCase();

    if (lowerTitle.includes("berhasil")) {
      setAlertType("success");
    } else if (lowerTitle.includes("gagal")) {
      setAlertType("error");
    } else {
      setAlertType("warning");
    }

    setAlertVisible(true);
  };

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const updated = new Set(prev);

      if (updated.has(id)) {
        updated.delete(id);
      } else {
        updated.add(id);
      }

      return updated;
    });
  };

  // ==========================================
  // IMPLEMENTASI API CALL (Sesuai Modul 3)
  // ==========================================
  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMsg("");

      const result = await fetchExploreOutfits();

      setApiData(shuffleOutfits(result));
      setVisibleCount(ITEMS_PER_PAGE);
    } catch (error: any) {
      setErrorMsg(error.message || "Terjadi kesalahan saat memuat data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter & Pagination Logic

  const filteredData = useMemo(() => {
    return apiData.filter((item) => {
      const matchesSearch = item.title
        .toLowerCase()
        .includes(searchQuery.toLowerCase());

      const matchesCategory =
        activeCategory === "All"
          ? true
          : activeCategory === "Favorites"
            ? favoriteIds.has(item.id)
            : item.category === activeCategory;

      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, activeCategory, apiData, favoriteIds]);

  const currentData = useMemo(() => {
    return filteredData.slice(0, visibleCount);
  }, [filteredData, visibleCount]);

  const handleCategoryChange = (catId: string) => {
    setActiveCategory(catId);
    setVisibleCount(ITEMS_PER_PAGE);
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    setVisibleCount(ITEMS_PER_PAGE);
  };

  // MEMBAGIKAN FOTO PRODUK

  const handleShare = async (item: ExploreOutfit) => {
    try {
      if (!item.imageUrl) {
        showAlert("Peringatan", "Link gambar tidak tersedia.");
        return;
      }

      const shareText = `Lihat gambar:\n${item.imageUrl}`;

      if (Platform.OS === "web") {
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(shareText);
          } else {
            const textArea = document.createElement("textarea");
            textArea.value = shareText;
            textArea.style.position = "fixed";
            textArea.style.left = "-9999px";

            document.body.appendChild(textArea);
            textArea.select();

            const copied = document.execCommand("copy");
            document.body.removeChild(textArea);

            if (!copied) {
              throw new Error("Gagal menyalin link.");
            }
          }

          showAlert(
            "Berhasil",
            "Link gambar berhasil disalin! Silakan tempel di aplikasi tujuan.",
          );
        } catch (error) {
          console.log("Web Share Error:", error);
          showAlert("Gagal", "Gagal menyalin link gambar.");
        }

        return;
      }

      await Share.share({
        message: shareText,
      });
    } catch (error) {
      console.log("Share Error:", error);
      showAlert("Gagal", "Gagal membagikan link gambar.");
    }
  };

  // ==========================================
  // TAMPILAN ERROR (JIKA API GAGAL)
  // ==========================================
  if (errorMsg) {
    return (
      <SafeAreaView
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center", padding: 20 },
        ]}
      >
        <Ionicons name="cloud-offline-outline" size={60} color="#EF4444" />
        <Text
          style={{
            marginTop: 16,
            color: "#EF4444",
            fontWeight: "700",
            fontSize: 18,
            textAlign: "center",
          }}
        >
          Gagal Memuat Data
        </Text>
        <Text style={{ marginTop: 8, color: "#64748B", textAlign: "center" }}>
          {errorMsg}
        </Text>
        <TouchableOpacity
          style={{
            marginTop: 24,
            backgroundColor: "#1E3A8A",
            paddingVertical: 12,
            paddingHorizontal: 24,
            borderRadius: 20,
          }}
          onPress={() => {
            // Reload halaman dengan me-restart state
            setApiData([]);
            setIsLoading(true);
            setErrorMsg("");
            // Memicu useEffect lagi (cara paling mudah di sini adalah restart aplikasi atau pindah tab)
            // Untuk demo, kita bisa alert saja
            showAlert(
              "Informasi",
              "Silakan tarik ke bawah atau restart aplikasi untuk mencoba lagi.",
            );
          }}
        >
          <Text style={{ color: "#FFF", fontWeight: "700" }}>Coba Lagi</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ==========================================
  // TAMPILAN UTAMA (JIKA DATA BERHASIL DIAMBIL)
  // ==========================================
  return (
    <SafeAreaView style={styles.container}>
      {/* BACKGROUND */}
      <View style={styles.bgBlobTopLeft} />
      <View style={styles.bgBlobBottomRight} />
      <MaterialCommunityIcons
        name="hanger"
        size={150}
        color="#E0EFFE"
        style={styles.bgHangerIconRight}
      />

      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>EXPLORE</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadData}
            colors={["#1E3A8A"]}
            tintColor="#1E3A8A"
          />
        }
        onMomentumScrollEnd={(event) => {
          const { layoutMeasurement, contentOffset, contentSize } =
            event.nativeEvent;

          const isNearBottom =
            layoutMeasurement.height + contentOffset.y >=
            contentSize.height - 150;

          if (
            isNearBottom &&
            !isLoadingMore &&
            !isLoading &&
            activeCategory !== "Favorites" &&
            visibleCount < filteredData.length
          ) {
            setIsLoadingMore(true);

            setVisibleCount((prev) =>
              Math.min(prev + ITEMS_PER_PAGE, filteredData.length),
            );

            setTimeout(() => {
              setIsLoadingMore(false);
            }, 400);
          }
        }}
      >
        {/* TITLE */}
        <View style={styles.titleContainer}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={styles.decoLines}>
              <View style={styles.decoLine} />
              <View style={styles.decoLine} />
            </View>
            <Text style={styles.title}>Explore Your Style!</Text>
          </View>
          <Text style={styles.subtitle}>
            Temukan inspirasi outfit yang cocok untuk kamu ✨
          </Text>
        </View>

        {/* SEARCH */}
        <View style={styles.searchWrapper}>
          <View style={styles.searchContainer}>
            <Ionicons name="search-outline" size={20} color="#64748B" />
            <TextInput
              style={styles.searchInput}
              placeholder="Cari gaya atau nama pakaian..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={handleSearchChange}
            />
          </View>
          <TouchableOpacity style={styles.searchBtn}>
            <Ionicons name="search" size={20} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* CATEGORIES */}
        <View style={styles.categoryWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryScroll}
          >
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.chip, isActive && styles.chipActive]}
                  onPress={() => handleCategoryChange(cat.id)}
                >
                  <MaterialCommunityIcons
                    name={cat.icon as any}
                    size={18}
                    color={isActive ? "#FFFFFF" : "#1E3A8A"}
                  />
                  <Text
                    style={[styles.chipText, isActive && styles.chipTextActive]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* GRID */}
        <View
          style={[
            styles.gridContainer,
            {
              paddingHorizontal: horizontalPadding,
              columnGap: columnGap,
              rowGap: 16,
            },
          ]}
        >
          {currentData.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Outfit tidak ditemukan.</Text>
            </View>
          ) : (
            currentData.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.card,
                  {
                    width: cardWidth,
                  },
                ]}
              >
                <View
                  style={[
                    styles.imageWrapper,
                    {
                      height: imageHeight,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.cardImage}
                    resizeMode="contain"
                  />
                  <TouchableOpacity
                    style={styles.heartBtn}
                    onPress={() => toggleFavorite(item.id)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={
                        favoriteIds.has(item.id) ? "heart" : "heart-outline"
                      }
                      size={22}
                      color={favoriteIds.has(item.id) ? "#EF4444" : "#1E3A8A"}
                    />
                  </TouchableOpacity>
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={styles.cardTagsRow}>
                    <Text style={styles.cardCategory}>{item.category}</Text>
                    <View style={styles.dotSeparator} />
                    <Text style={styles.cardTags}>{item.tags}</Text>
                  </View>
                </View>
                <View
                  style={{
                    paddingHorizontal: 12,
                    paddingBottom: 12,
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  {/* TOMBOL SHARE */}
                  <TouchableOpacity
                    onPress={() => handleShare(item)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      backgroundColor: "#EFF6FF",
                      paddingVertical: 7,
                      paddingHorizontal: 10,
                      borderRadius: 20,
                    }}
                  >
                    <Ionicons
                      name="share-social-outline"
                      size={16}
                      color="#2563EB"
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "700",
                        color: "#2563EB",
                      }}
                    >
                      Share
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>

        {isLoadingMore && (
          <View style={{ padding: 20, alignItems: "center" }}>
            <ActivityIndicator size="small" color="#1E3A8A" />
            <Text style={{ color: "#64748B", marginTop: 8 }}>
              Memuat outfit lainnya...
            </Text>
          </View>
        )}

        {visibleCount >= filteredData.length && filteredData.length > 0 && (
          <Text
            style={{
              textAlign: "center",
              color: "#94A3B8",
              padding: 20,
            }}
          >
            Kamu sudah melihat semua outfit ✨
          </Text>
        )}
      </ScrollView>

      <Modal
        visible={alertVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAlertVisible(false)}
      >
        <View style={styles.alertOverlay}>
          <View style={styles.alertCard}>
            <View
              style={[
                styles.alertIcon,
                {
                  backgroundColor:
                    alertType === "success"
                      ? "#DCFCE7"
                      : alertType === "error"
                        ? "#FEE2E2"
                        : "#FEF3C7",
                },
              ]}
            >
              <Ionicons
                name={
                  alertType === "success"
                    ? "checkmark-circle"
                    : alertType === "error"
                      ? "close-circle"
                      : "alert-circle"
                }
                size={42}
                color={
                  alertType === "success"
                    ? "#16A34A"
                    : alertType === "error"
                      ? "#DC2626"
                      : "#D97706"
                }
              />
            </View>

            <Text style={styles.alertTitle}>{alertTitle}</Text>
            <Text style={styles.alertMessage}>{alertMessage}</Text>

            <TouchableOpacity
              style={styles.alertButton}
              onPress={() => setAlertVisible(false)}
            >
              <Text style={styles.alertButtonText}>Mengerti</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC", overflow: "hidden" },
  bgBlobTopLeft: {
    position: "absolute",
    top: -80,
    left: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "#E0EFFE",
    opacity: 0.6,
  },
  bgBlobBottomRight: {
    position: "absolute",
    bottom: -80,
    right: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "#E0EFFE",
    opacity: 0.5,
  },
  bgHangerIconRight: {
    position: "absolute",
    top: 100,
    right: -40,
    opacity: 0.3,
    transform: [{ rotate: "15deg" }],
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    zIndex: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#1E3A8A",
    letterSpacing: 1,
  },
  backBtn: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 20,
    elevation: 2,
  },
  backBtnText: { fontSize: 12, fontWeight: "600", color: "#1E3A8A" },
  titleContainer: {
    alignItems: "center",
    marginTop: 20,
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    color: "#1E3A8A",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    marginTop: 8,
  },
  decoLines: { flexDirection: "row", gap: 4 },
  decoLine: {
    width: 3,
    height: 15,
    backgroundColor: "#1E3A8A",
    transform: [{ rotate: "45deg" }],
  },
  searchWrapper: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 20,
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 14,
    color: "#1E293B",
    marginLeft: 8,
  },
  searchBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#1E3A8A",
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
  },
  categoryWrapper: { marginBottom: 24 },
  categoryScroll: { paddingHorizontal: 20, gap: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 30,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F1F5F9",
    elevation: 1,
  },

  chipActive: {
    backgroundColor: "#1E3A8A",
    borderColor: "#1E3A8A",
  },

  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1E3A8A",
  },

  chipTextActive: {
    color: "#FFFFFF",
  },

  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    marginBottom: 0,
    overflow: "hidden",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },

  imageWrapper: {
    width: "100%",
    height: 220,
    position: "relative",
    backgroundColor: "#F8FAFC",
    padding: 8,
  },
  cardImage: { width: "100%", height: "100%" },
  heartBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 2,
  },
  cardBody: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
  cardTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 4,
  },
  cardTagsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardCategory: { fontSize: 12, color: "#64748B", fontWeight: "500" },
  dotSeparator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
  },
  cardTags: { fontSize: 12, color: "#64748B", fontWeight: "500" },
  cardFooter: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    alignItems: "flex-end",
  },
  detailBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F8FAFC",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  detailBtnText: { fontSize: 12, fontWeight: "700", color: "#1E3A8A" },
  emptyState: { width: "100%", alignItems: "center", marginTop: 40 },
  emptyText: { color: "#94A3B8", fontSize: 16 },
  paginationContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
    marginBottom: 30,
  },
  pageArrowBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
  },
  pageNumberBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
  },
  pageNumberBtnActive: { backgroundColor: "#1E3A8A", borderColor: "#1E3A8A" },
  pageNumberText: { fontSize: 14, fontWeight: "700", color: "#64748B" },
  pageNumberTextActive: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },

  alertOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  alertCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    elevation: 10,
  },

  alertIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },

  alertTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#1E3A8A",
    textAlign: "center",
    marginBottom: 10,
  },

  alertMessage: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },

  alertButton: {
    width: "100%",
    backgroundColor: "#1E3A8A",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },

  alertButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
});
