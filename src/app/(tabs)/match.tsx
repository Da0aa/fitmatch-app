import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import { useWardrobe, WardrobeItem } from "../../context/WardrobeContext";
import { supabase } from "../../lib/supabase";

const DEFAULT_CATEGORIES = ["Tops", "Bottoms", "Outer", "Shoes", "Accessories"];
interface SavedOutfit {
  id: string;
  user_id: string;
  name: string;
  items: WardrobeItem[];
  created_at: string;
}

const getCategoryLabel = (category: string) => {
  const labels: Record<string, string> = {
    Tops: "Atasan",
    Bottoms: "Bawahan",
    Outer: "Outer",
    Shoes: "Sepatu",
    Accessories: "Aksesori",
  };

  return labels[category] || category;
};

const getCategoryIcon = (category: string) => {
  const icons: Record<string, string> = {
    Tops: "tshirt-crew",
    Bottoms: "human-male",
    Outer: "jacket",
    Shoes: "shoe-sneaker",
    Accessories: "watch",
  };

  return icons[category] || "tag-outline";
};

export default function MatchScreen() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const { wardrobeItems } = useWardrobe();
  const { width } = useWindowDimensions();
  const [outfitName, setOutfitName] = useState("");

  const isDesktop = width >= 768;

  const [step, setStep] = useState<"select" | "loading" | "result">("select");
  const [activeTab, setActiveTab] = useState("Tops");

  const [selectedItems, setSelectedItems] = useState<WardrobeItem[]>([]);

  const [matchResult, setMatchResult] = useState<WardrobeItem[]>([]);
  const [alertVisible, setAlertVisible] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [alertTitle, setAlertTitle] = useState("Berhasil!");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertIsError, setAlertIsError] = useState(false);

  const [activeView, setActiveView] = useState<"create" | "saved">("create");

  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [isLoadingOutfits, setIsLoadingOutfits] = useState(false);

  const [selectedSavedOutfit, setSelectedSavedOutfit] =
    useState<SavedOutfit | null>(null);

  const [detailVisible, setDetailVisible] = useState(false);

  const displayedItems = wardrobeItems.filter(
    (item: WardrobeItem) => item.category === activeTab,
  );

  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);

  useEffect(() => {
    let isMounted = true;

    const loadCategories = async () => {
      if (!user?.id) return;

      try {
        const saved = await AsyncStorage.getItem(
          `fitmatch_categories_${user.id}`,
        );

        if (saved && isMounted) {
          const parsed = JSON.parse(saved);

          if (
            Array.isArray(parsed) &&
            parsed.every((item) => typeof item === "string")
          ) {
            setCategories([
              ...DEFAULT_CATEGORIES,
              ...parsed.filter((item) => !DEFAULT_CATEGORIES.includes(item)),
            ]);
          }
        }
      } catch (error) {
        console.error("Gagal memuat kategori Match:", error);
      }
    };

    loadCategories();

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  const handleSelectItem = (item: WardrobeItem) => {
    setSelectedItems((prev) => {
      const alreadySelected = prev.some((selected) => selected.id === item.id);

      if (alreadySelected) {
        return prev.filter((selected) => selected.id !== item.id);
      }

      return [...prev, item];
    });
  };

  const isReadyToMatch = selectedItems.length >= 2;

  const generateMatch = () => {
    if (!isReadyToMatch) return;

    setStep("loading");

    setTimeout(() => {
      setMatchResult([...selectedItems]);
      setStep("result");
    }, 1500);
  };

  const saveOutfit = async () => {
    if (!user?.id) {
      setAlertTitle("Gagal!");
      setAlertMessage("Silakan login terlebih dahulu.");
      setAlertIsError(true);
      setAlertVisible(true);
      return;
    }

    if (matchResult.length === 0) {
      setAlertTitle("Gagal!");
      setAlertMessage("Belum ada outfit yang bisa disimpan.");
      setAlertIsError(true);
      setAlertVisible(true);
      return;
    }

    try {
      setIsSaving(true);

      const finalOutfitName = outfitName.trim();

      if (!finalOutfitName) {
        setAlertTitle("Nama Outfit Kosong");
        setAlertMessage("Silakan masukkan nama outfit terlebih dahulu.");
        setAlertIsError(true);
        setAlertVisible(true);
        return;
      }

      const outfitItems = matchResult.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        imageUri: item.imageUri,
      }));

      const { data, error } = await supabase
        .from("saved_outfits")
        .insert({
          user_id: user.id,
          name: finalOutfitName,
          items: outfitItems,
        })
        .select()
        .single();

      if (error) {
        console.log("ERROR SIMPAN OUTFIT:", error);
        throw error;
      }

      console.log("OUTFIT BERHASIL MASUK:", data);
      setOutfitName("");

      setAlertTitle("Berhasil!");
      setAlertMessage("Outfit berhasil disimpan ke koleksi kamu.");
      setAlertIsError(false);
      setAlertVisible(true);
    } catch (error) {
      console.error("Gagal menyimpan outfit:", error);

      setAlertTitle("Gagal Menyimpan!");
      setAlertMessage(
        "Terjadi kesalahan saat menyimpan outfit. Silakan coba lagi.",
      );
      setAlertIsError(true);
      setAlertVisible(true);
    } finally {
      setIsSaving(false);
    }
  };

  const fetchSavedOutfits = async () => {
    if (!user?.id) return;

    try {
      setIsLoadingOutfits(true);

      const { data, error } = await supabase
        .from("saved_outfits")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setSavedOutfits((data || []) as SavedOutfit[]);
    } catch (error) {
      console.error("Gagal mengambil outfit:", error);
    } finally {
      setIsLoadingOutfits(false);
    }
  };

  useEffect(() => {
    if (activeView === "saved") {
      fetchSavedOutfits();
    }
  }, [activeView, user?.id]);

  const deleteSavedOutfit = async (id: string) => {
    try {
      const { error } = await supabase
        .from("saved_outfits")
        .delete()
        .eq("id", id)
        .eq("user_id", user?.id);

      if (error) throw error;

      setSavedOutfits((prev) => prev.filter((outfit) => outfit.id !== id));

      setDetailVisible(false);
      setSelectedSavedOutfit(null);

      setAlertTitle("Berhasil!");
      setAlertMessage("Outfit berhasil dihapus.");
      setAlertIsError(false);
      setAlertVisible(true);
    } catch (error) {
      console.error("Gagal menghapus outfit:", error);

      setAlertTitle("Gagal!");
      setAlertMessage("Outfit gagal dihapus.");
      setAlertIsError(true);
      setAlertVisible(true);
    }
  };

  // TAMPILAN UTAMA
  return (
    <SafeAreaView style={styles.container}>
      {/* BACKGROUND DECORATIONS */}
      <View style={styles.bgBlobTopLeft} />
      <View style={styles.bgBlobBottomRight} />
      <MaterialCommunityIcons
        name="hanger"
        size={150}
        color="#E0EFFE"
        style={styles.bgHangerIconLeft}
      />
      <MaterialCommunityIcons
        name="hanger"
        size={120}
        color="#E0EFFE"
        style={styles.bgHangerIconRight}
      />

      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>MATCH</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.mainTabs}>
        <TouchableOpacity
          style={[
            styles.mainTab,
            activeView === "create" && styles.mainTabActive,
          ]}
          onPress={() => {
            setActiveView("create");
            setStep("select");
          }}
        >
          <Ionicons
            name="sparkles"
            size={18}
            color={activeView === "create" ? "#FFFFFF" : "#1E3A8A"}
          />
          <Text
            style={[
              styles.mainTabText,
              activeView === "create" && styles.mainTabTextActive,
            ]}
          >
            Buat Outfit
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.mainTab,
            activeView === "saved" && styles.mainTabActive,
          ]}
          onPress={() => setActiveView("saved")}
        >
          <Ionicons
            name="bookmark"
            size={18}
            color={activeView === "saved" ? "#FFFFFF" : "#1E3A8A"}
          />
          <Text
            style={[
              styles.mainTabText,
              activeView === "saved" && styles.mainTabTextActive,
            ]}
          >
            Outfit Tersimpan
          </Text>
        </TouchableOpacity>
      </View>

      {activeView === "saved" && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Outfit Tersimpan</Text>
            <Text style={styles.subtitle}>
              Semua kombinasi outfit favorit yang pernah kamu simpan.
            </Text>
          </View>

          <View style={styles.savedHeader}>
            <Text style={styles.gridTitle}>
              Koleksi Saya ({savedOutfits.length})
            </Text>

            <TouchableOpacity onPress={fetchSavedOutfits}>
              <Ionicons name="refresh" size={22} color="#1E3A8A" />
            </TouchableOpacity>
          </View>

          {isLoadingOutfits ? (
            <ActivityIndicator
              size="large"
              color="#1E3A8A"
              style={{ marginTop: 40 }}
            />
          ) : savedOutfits.length === 0 ? (
            <View style={styles.savedEmpty}>
              <Ionicons name="bookmark-outline" size={60} color="#94A3B8" />

              <Text style={styles.emptyText}>Belum ada outfit tersimpan.</Text>

              <Text style={styles.savedEmptySubtitle}>
                Buat kombinasi pakaian dan simpan outfit favoritmu.
              </Text>

              <TouchableOpacity
                style={styles.addBtn}
                onPress={() => setActiveView("create")}
              >
                <Text style={styles.addBtnText}>Buat Outfit Sekarang</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.savedGrid}>
              {savedOutfits.map((outfit) => (
                <View key={outfit.id} style={styles.savedCard}>
                  {/* Bagian kartu yang membuka detail */}
                  <TouchableOpacity
                    style={styles.savedCardContent}
                    activeOpacity={0.85}
                    onPress={() => {
                      setSelectedSavedOutfit(outfit);
                      setDetailVisible(true);
                    }}
                  >
                    <View style={styles.savedImageGrid}>
                      {outfit.items.slice(0, 4).map((item) => (
                        <View key={item.id} style={styles.savedImageWrapper}>
                          <Image
                            source={{ uri: item.imageUri }}
                            style={styles.savedImage}
                            resizeMode="contain"
                          />
                        </View>
                      ))}
                    </View>

                    <View style={styles.savedCardInfo}>
                      <Text style={styles.savedCardTitle} numberOfLines={1}>
                        {outfit.name}
                      </Text>

                      <Text style={styles.savedCardSubtitle}>
                        {outfit.items.length} pakaian
                      </Text>

                      <Text style={styles.savedCardDate}>
                        {new Date(outfit.created_at).toLocaleDateString(
                          "id-ID",
                        )}
                      </Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color="#1E3A8A"
                    />
                  </TouchableOpacity>

                  {/* Tombol hapus terpisah */}
                  <TouchableOpacity
                    style={styles.deleteCardButton}
                    onPress={() => deleteSavedOutfit(outfit.id)}
                  >
                    <Ionicons name="trash-outline" size={18} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* ========================================= */}
      {/* TAHAP 1: PILIH PAKAIAN */}
      {/* ========================================= */}
      {activeView === "create" && step === "select" && (
        <View style={{ flex: 1 }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 120 }}
          >
            <View style={styles.titleContainer}>
              <Text style={styles.title}>Pilih Kategori Pakaian</Text>
              <Text style={styles.subtitle}>
                Pilih kategori terlebih dahulu, lalu temukan pakaian yang cocok
                denganmu!
              </Text>
            </View>

            {/* TAB KATEGORI */}
            <View
              style={[
                styles.tabWrapper,
                isDesktop && { justifyContent: "center", gap: 20 },
              ]}
            >
              {categories.map((category) => {
                const isActive = activeTab === category;

                return (
                  <TouchableOpacity
                    key={category}
                    style={[styles.tabBtn, isActive && styles.tabBtnActive]}
                    onPress={() => setActiveTab(category)}
                  >
                    {isActive && (
                      <View style={styles.decoLinesActive}>
                        <View style={styles.decoLine} />
                        <View style={styles.decoLine} />
                      </View>
                    )}

                    <MaterialCommunityIcons
                      name={getCategoryIcon(category) as any}
                      size={24}
                      color={isActive ? "#FFFFFF" : "#1E3A8A"}
                    />

                    <Text
                      style={[styles.tabText, isActive && styles.tabTextActive]}
                    >
                      {getCategoryLabel(category)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Section Header Grid */}
            <View style={styles.gridHeader}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Ionicons name="sparkles" size={20} color="#1E3A8A" />
                <Text style={styles.gridTitle}>
                  Daftar {getCategoryLabel(activeTab)} Kamu
                </Text>
              </View>
              <TouchableOpacity style={styles.sortBtn}>
                <Text style={styles.sortText}>Terbaru</Text>
                <Ionicons name="chevron-down" size={14} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Grid Pakaian */}
            <View style={styles.gridContainer}>
              {displayedItems.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyText}>
                    Belum ada pakaian di kategori ini.
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push("/wardrobe")}
                    style={styles.addBtn}
                  >
                    <Text style={styles.addBtnText}>Tambah ke Wardrobe</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                displayedItems.map((item: WardrobeItem) => {
                  const isSelected = selectedItems.some(
                    (selected) => selected.id === item.id,
                  );

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.itemCard,
                        isSelected && styles.itemCardActive,
                      ]}
                      onPress={() => handleSelectItem(item)}
                      activeOpacity={0.8}
                    >
                      {/* Wadah Gambar dengan Background agar gambar utuh */}
                      <View style={styles.itemImageWrapper}>
                        <Image
                          source={{ uri: item.imageUri }}
                          style={styles.itemImage}
                          resizeMode="contain"
                        />
                      </View>

                      <View
                        style={[
                          styles.radioCircle,
                          isSelected && styles.radioCircleActive,
                        ]}
                      >
                        {isSelected && <View style={styles.radioInner} />}
                      </View>

                      <View style={styles.itemTextWrapper}>
                        <Text style={styles.itemText} numberOfLines={2}>
                          {item.name}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </ScrollView>

          {/* BOTTOM BAR */}
          <View style={styles.floatingBottomBar}>
            <TouchableOpacity
              style={[
                styles.generateBtn,
                !isReadyToMatch && styles.generateBtnDisabled,
              ]}
              onPress={generateMatch}
              disabled={!isReadyToMatch}
            >
              <Ionicons name="sparkles" size={20} color="#FFF" />
              <Text style={styles.generateBtnText}>Generate Outfit ✨</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ========================================= */}
      {/* TAHAP 2: LOADING */}
      {/* ========================================= */}
      {activeView === "create" && step === "loading" && (
        <View style={styles.loadingContainer}>
          <View style={styles.loadingIconWrapper}>
            <View style={styles.loadingRing} />
            <Ionicons name="shirt" size={80} color="#3B82F6" />
          </View>
          <Text style={styles.loadingTitle}>Memproses Outfit...</Text>
          <ActivityIndicator
            size="small"
            color="#2563EB"
            style={{ marginTop: 20 }}
          />
        </View>
      )}

      {/* ========================================= */}
      {/* TAHAP 3: HASIL */}
      {/* ========================================= */}
      {activeView === "create" && step === "result" && (
        <ScrollView contentContainerStyle={styles.resultScrollContent}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Outfit Rekomendasi!</Text>
            <Text style={styles.subtitle}>
              Ini dia padu padan terbaik dari lemari kamu.
            </Text>
          </View>

          <View
            style={[styles.resultLayout, isDesktop && { flexDirection: "row" }]}
          >
            <View style={styles.leftColumn}>
              <View style={styles.imageStackContainer}>
                <View style={styles.resultItemsGrid}>
                  {matchResult.map((item) => (
                    <View key={item.id} style={styles.resultPreviewItem}>
                      <Image
                        source={{ uri: item.imageUri }}
                        style={styles.resultPreviewImage}
                        resizeMode="contain"
                      />

                      <Text style={styles.detailName} numberOfLines={1}>
                        {item.name}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.rightColumn}>
              <View style={styles.ratingCard}>
                <View style={styles.ratingLeft}>
                  <Text style={styles.ratingTitle}>Rating Outfit</Text>
                  <Text style={styles.ratingScore}>⭐ 4.8 / 5</Text>
                </View>
                <View style={styles.ratingRight}>
                  <Text style={styles.ratingMatchText}>Cocok Banget!</Text>
                </View>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricValue}>5 / 5</Text>
                  <Text style={styles.metricLabel}>Kecocokan Warna</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricValue}>4.5 / 5</Text>
                  <Text style={styles.metricLabel}>Keserasian Style</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricValue}>5 / 5</Text>
                  <Text style={styles.metricLabel}>Kesesuaian Outfit</Text>
                </View>
              </View>

              <View style={styles.suggestionSection}>
                <Text style={styles.sectionTitleText}>💡 Saran</Text>
                <View style={styles.suggestionBox}>
                  <Text style={styles.suggestionText}>
                    Kamu telah mengombinasikan {matchResult.length} pakaian dari
                    berbagai kategori. Coba padukan sesuai gaya dan kebutuhan
                    aktivitasmu!
                  </Text>
                </View>
              </View>

              <View style={styles.detailSection}>
                <Text style={styles.sectionTitleText}>👕 Detail Outfit</Text>
                {matchResult.map((item, index) => (
                  <View key={index} style={styles.detailItem}>
                    <Image
                      source={{ uri: item.imageUri }}
                      style={styles.detailImage}
                    />
                    <View style={styles.detailTextWrapper}>
                      <Text style={styles.detailName}>{item.name}</Text>
                      <Text style={styles.detailCategory}>
                        {getCategoryLabel(item.category)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.outfitNameContainer}>
            <Text style={styles.outfitNameLabel}>Nama Outfit</Text>

            <TextInput
              style={styles.outfitNameInput}
              placeholder="Contoh: Outfit Kuliah"
              placeholderTextColor="#94A3B8"
              value={outfitName}
              onChangeText={setOutfitName}
              maxLength={40}
            />
          </View>

          <View
            style={[
              styles.actionRow,
              isDesktop && {
                maxWidth: 600,
                alignSelf: "center",
                width: "100%",
              },
            ]}
          >
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => setStep("select")}
            >
              <Ionicons name="refresh" size={20} color="#1E3A8A" />
              <Text style={styles.retryBtnText}>Coba Lagi</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, isSaving && { opacity: 0.6 }]}
              onPress={saveOutfit}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Ionicons name="download-outline" size={20} color="#FFF" />
              )}

              <Text style={styles.saveBtnText}>
                {isSaving ? "Menyimpan..." : "Simpan Outfit"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      <Modal
        visible={alertVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAlertVisible(false)}
      >
        <View style={styles.alertOverlay}>
          <View style={styles.alertCard}>
            <View style={styles.alertIcon}>
              <Ionicons
                name={alertIsError ? "close-circle" : "checkmark-circle"}
                size={42}
                color={alertIsError ? "#DC2626" : "#16A34A"}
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

      <Modal
        visible={detailVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailVisible(false)}
      >
        <View style={styles.alertOverlay}>
          <View style={styles.outfitDetailCard}>
            <View style={styles.detailModalHeader}>
              <Text style={styles.title}>Detail Outfit</Text>

              <TouchableOpacity onPress={() => setDetailVisible(false)}>
                <Ionicons name="close-circle" size={28} color="#64748B" />
              </TouchableOpacity>
            </View>

            {selectedSavedOutfit && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.savedCardTitle}>
                  {selectedSavedOutfit.name}
                </Text>

                <Text style={styles.subtitle}>
                  {selectedSavedOutfit.items.length} pakaian
                </Text>

                {selectedSavedOutfit.items.map((item) => (
                  <View key={item.id} style={styles.detailItem}>
                    <Image
                      source={{ uri: item.imageUri }}
                      style={styles.detailImage}
                      resizeMode="contain"
                    />

                    <View style={styles.detailTextWrapper}>
                      <Text style={styles.detailName}>{item.name}</Text>
                      <Text style={styles.detailCategory}>
                        {getCategoryLabel(item.category)}
                      </Text>
                    </View>
                  </View>
                ))}

                <TouchableOpacity
                  style={styles.deleteOutfitButton}
                  onPress={() => deleteSavedOutfit(selectedSavedOutfit.id)}
                >
                  <Ionicons name="trash-outline" size={19} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Hapus Outfit</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC", overflow: "hidden" },

  resultItemsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },

  resultPreviewItem: {
    width: "45%",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 8,
  },

  resultPreviewImage: {
    width: "100%",
    height: 130,
  },

  // --- BACKGROUND DECORATIONS ---
  bgBlobTopLeft: {
    position: "absolute",
    top: -80,
    left: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "#E0EFFE",
    opacity: 0.7,
  },
  bgBlobBottomRight: {
    position: "absolute",
    bottom: -80,
    right: -80,
    width: 350,
    height: 350,
    borderRadius: 175,
    backgroundColor: "#E0EFFE",
    opacity: 0.6,
  },
  bgHangerIconLeft: {
    position: "absolute",
    bottom: 50,
    left: -30,
    opacity: 0.3,
    transform: [{ rotate: "-20deg" }],
  },
  bgHangerIconRight: {
    position: "absolute",
    top: 80,
    right: -20,
    opacity: 0.3,
    transform: [{ rotate: "15deg" }],
  },

  // --- HEADER ---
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

  // --- TAHAP 1: PILIH PAKAIAN ---
  titleContainer: {
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
    color: "#1E3A8A",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
  },

  // Tab Kapsul
  tabWrapper: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 30,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: "transparent",
    elevation: 2,
    position: "relative",
  },
  tabBtnActive: { backgroundColor: "#1E3A8A", borderColor: "#1E3A8A" },
  tabText: { fontSize: 15, fontWeight: "700", color: "#1E3A8A" },
  tabTextActive: { color: "#FFFFFF" },
  decoLinesActive: {
    position: "absolute",
    top: -12,
    right: 10,
    flexDirection: "row",
    gap: 4,
  },
  decoLine: {
    width: 3,
    height: 10,
    backgroundColor: "#1E3A8A",
    transform: [{ rotate: "45deg" }],
  },

  // Grid Header
  gridHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  gridTitle: { fontSize: 18, fontWeight: "800", color: "#1E3A8A" },
  sortBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 4,
  },
  sortText: { fontSize: 12, fontWeight: "600", color: "#64748B" },

  // Grid Pakaian
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 20,
    gap: 12,
  },
  itemCard: {
    width: "31%", // 3 kolom
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "transparent",
    elevation: 2,
    paddingBottom: 12,
    overflow: "hidden",
  },
  itemCardActive: { borderColor: "#1E3A8A" },

  // PERBAIKAN: Kunci tinggi wadah gambar & Beri Background
  itemImageWrapper: {
    width: "100%",
    height: 160, // Tinggi kotak gambar
    backgroundColor: "#F8FAFC", // Background abu-abu muda agar tidak terlihat kosong
    padding: 8, // Jarak agar gambar tidak menempel di pinggir
  },
  itemImage: {
    width: "100%",
    height: "100%",
    resizeMode: "contain", // Memastikan gambar terlihat utuh (tidak terpotong)
  },

  radioCircle: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.8)",
    borderWidth: 2,
    borderColor: "#CBD5E1",
    justifyContent: "center",
    alignItems: "center",
  },
  radioCircleActive: { borderColor: "#1E3A8A", backgroundColor: "#FFFFFF" },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#1E3A8A",
  },

  itemTextWrapper: {
    paddingHorizontal: 8,
    paddingTop: 10,
    height: 40,
    justifyContent: "center",
  },
  itemText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
    textAlign: "center",
  },

  emptyState: { width: "100%", alignItems: "center", marginTop: 20 },
  emptyText: { color: "#94A3B8", marginBottom: 12 },
  addBtn: {
    backgroundColor: "#E0E7FF",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  addBtnText: { color: "#1E3A8A", fontWeight: "700" },

  // Tombol Melayang Bawah
  floatingBottomBar: {
    position: "absolute",
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 10,
  },
  generateBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1E3A8A",
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 30,
    gap: 10,
    elevation: 6,
    shadowColor: "#1E3A8A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  generateBtnDisabled: {
    backgroundColor: "#94A3B8",
    elevation: 0,
    shadowOpacity: 0,
  },
  generateBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },

  // --- TAHAP 2: LOADING ---
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingIconWrapper: {
    width: 160,
    height: 160,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
  },
  loadingRing: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 2,
    borderColor: "#BFDBFE",
    borderStyle: "dashed",
  },
  loadingTitle: { fontSize: 22, fontWeight: "900", color: "#1E3A8A" },

  // --- TAHAP 3: HASIL ---
  resultScrollContent: { padding: 20, paddingTop: 10, paddingBottom: 40 },
  resultLayout: { gap: 20, width: "100%", maxWidth: 1000, alignSelf: "center" },
  leftColumn: { flex: 1, width: "100%", maxWidth: 400, alignSelf: "center" },
  imageStackContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 30,
    padding: 20,
    height: 480,
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 5,
  },
  stackImgTop: {
    width: "100%",
    height: 180,
    resizeMode: "contain",
    position: "absolute",
    top: 20,
    left: 20,
    zIndex: 3,
  },
  stackImgBottom: {
    width: "100%",
    height: 180,
    resizeMode: "contain",
    position: "absolute",
    top: 160,
    left: 30,
    zIndex: 2,
  },
  stackImgShoe: {
    width: "80%",
    height: 150,
    resizeMode: "contain",
    position: "absolute",
    top: 300,
    left: 40,
    zIndex: 4,
  },

  rightColumn: { flex: 1.2, width: "100%", gap: 16 },
  ratingCard: {
    flexDirection: "row",
    backgroundColor: "#E0EFFE",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    justifyContent: "space-between",
  },
  ratingLeft: { flex: 1 },
  ratingTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 8,
  },
  ratingScore: { fontSize: 24, fontWeight: "900", color: "#1E3A8A" },
  ratingRight: { flex: 1, alignItems: "center" },
  ratingMatchText: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E3A8A",
    fontStyle: "italic",
  },

  metricsRow: { flexDirection: "row", gap: 12 },
  metricBox: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  metricLabel: {
    fontSize: 11,
    color: "#64748B",
    textAlign: "center",
    marginTop: 8,
  },
  metricValue: { fontSize: 18, fontWeight: "800", color: "#1E3A8A" },

  suggestionSection: { marginTop: 10 },
  sectionTitleText: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 10,
  },
  suggestionBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#3B82F6",
  },
  suggestionText: { fontSize: 14, color: "#475569", lineHeight: 22 },

  detailSection: { marginTop: 10 },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 16,
    marginBottom: 10,
  },
  detailImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
    marginRight: 12,
    backgroundColor: "#F1F5F9",
  },
  detailTextWrapper: { flex: 1 },
  detailName: { fontSize: 14, fontWeight: "700", color: "#1E293B" },
  detailCategory: { fontSize: 12, color: "#64748B" },

  actionRow: { flexDirection: "row", gap: 12, marginTop: 30 },
  retryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    paddingVertical: 16,
    borderRadius: 30,
    gap: 8,
  },
  retryBtnText: { fontSize: 16, fontWeight: "700", color: "#1E3A8A" },
  saveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1E3A8A",
    paddingVertical: 16,
    borderRadius: 30,
    gap: 8,
    elevation: 4,
  },
  saveBtnText: { fontSize: 16, fontWeight: "700", color: "#FFFFFF" },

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
    backgroundColor: "#DCFCE7",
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

  mainTabs: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginTop: 18,
    marginBottom: 8,
    backgroundColor: "#E2E8F0",
    borderRadius: 16,
    padding: 5,
  },

  mainTab: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    paddingVertical: 12,
    borderRadius: 12,
  },

  mainTabActive: {
    backgroundColor: "#1E3A8A",
  },

  mainTabText: {
    color: "#1E3A8A",
    fontWeight: "700",
    fontSize: 13,
  },

  mainTabTextActive: {
    color: "#FFFFFF",
  },

  savedHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 20,
    marginBottom: 16,
  },

  savedGrid: {
    paddingHorizontal: 20,
    gap: 14,
  },

  savedCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    elevation: 2,
  },

  savedImageGrid: {
    width: 105,
    height: 105,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 3,
  },

  savedImageWrapper: {
    width: "48%",
    height: "48%",
    backgroundColor: "#F1F5F9",
    borderRadius: 7,
    overflow: "hidden",
  },

  savedImage: {
    width: "100%",
    height: "100%",
  },

  savedCardInfo: {
    flex: 1,
    marginLeft: 12,
  },

  savedCardTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E3A8A",
  },

  savedCardSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 5,
  },

  savedCardDate: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 5,
  },

  savedCardArrow: {
    paddingLeft: 5,
  },

  savedEmpty: {
    alignItems: "center",
    padding: 30,
    marginTop: 30,
  },

  savedEmptySubtitle: {
    textAlign: "center",
    color: "#64748B",
    fontSize: 13,
    marginBottom: 20,
  },

  outfitDetailCard: {
    width: "100%",
    maxWidth: 450,
    maxHeight: "85%",
    backgroundColor: "#F8FAFC",
    borderRadius: 24,
    padding: 22,
  },

  detailModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  deleteOutfitButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 15,
  },

  outfitNameContainer: {
    marginTop: 25,
    marginHorizontal: 5,
  },

  outfitNameLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 10,
  },

  outfitNameInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 14,
    color: "#1E293B",
  },

  deleteOutfitText: {
    color: "#DC2626",
    fontSize: 13,
    fontWeight: "700",
  },

  savedCardActions: {
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },

  deleteCardButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
  },

  savedCardContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
});
