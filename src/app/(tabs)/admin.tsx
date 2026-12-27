import { Redirect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Modal,
    Pressable,
    RefreshControl,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";

interface Profile {
  id: string;
  email: string | null;
  role: string;
}

interface Statistics {
  totalUsers: number;
  totalAdmins: number;
  totalRegularUsers: number;
  totalWardrobe: number;
  totalOutfits: number;
  totalReminders: number;
}

type ModalType = "confirm" | "success" | "error";

interface ModalData {
  visible: boolean;
  type: ModalType;
  title: string;
  message: string;
}

const initialStatistics: Statistics = {
  totalUsers: 0,
  totalAdmins: 0,
  totalRegularUsers: 0,
  totalWardrobe: 0,
  totalOutfits: 0,
  totalReminders: 0,
};

export default function AdminDashboard() {
  const { role, user, isLoading } = useAuth();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [statistics, setStatistics] = useState(initialStatistics);
  const [loadingData, setLoadingData] = useState(true);
  const [changingRole, setChangingRole] = useState(false);

  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [newRole, setNewRole] = useState("");

  const [customModal, setCustomModal] = useState<ModalData>({
    visible: false,
    type: "confirm",
    title: "",
    message: "",
  });

  const showModal = (type: ModalType, title: string, message: string) => {
    setCustomModal({
      visible: true,
      type,
      title,
      message,
    });
  };

  const closeModal = () => {
    if (!changingRole) {
      setCustomModal((prev) => ({ ...prev, visible: false }));
    }
  };

  const loadDashboard = useCallback(async () => {
    setLoadingData(true);

    try {
      const [profilesResult, wardrobeResult, outfitsResult, remindersResult] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id, email, role")
            .order("created_at", { ascending: false }),

          supabase
            .from("wardrobe_items")
            .select("id", { count: "exact", head: true }),

          supabase
            .from("saved_outfits")
            .select("id", { count: "exact", head: true }),

          supabase
            .from("event_reminders")
            .select("id", { count: "exact", head: true }),
        ]);

      if (profilesResult.error) throw profilesResult.error;
      if (wardrobeResult.error) throw wardrobeResult.error;
      if (outfitsResult.error) throw outfitsResult.error;
      if (remindersResult.error) throw remindersResult.error;

      const profileData = profilesResult.data ?? [];

      setProfiles(profileData);

      setStatistics({
        totalUsers: profileData.length,
        totalAdmins: profileData.filter((p) => p.role === "admin").length,
        totalRegularUsers: profileData.filter((p) => p.role === "user").length,
        totalWardrobe: wardrobeResult.count ?? 0,
        totalOutfits: outfitsResult.count ?? 0,
        totalReminders: remindersResult.count ?? 0,
      });
    } catch (error: any) {
      console.error("Gagal mengambil statistik:", error);
      showModal(
        "error",
        "Gagal Memuat Data",
        error.message || "Terjadi kesalahan saat mengambil data.",
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (role === "admin") {
      void loadDashboard();
    }
  }, [role, loadDashboard]);

  const changeRole = (profile: Profile) => {
    const targetRole = profile.role === "admin" ? "user" : "admin";

    setSelectedProfile(profile);
    setNewRole(targetRole);

    showModal(
      "confirm",
      "Ubah Role Pengguna?",
      `Apakah kamu yakin ingin mengubah role ${profile.email} menjadi ${targetRole.toUpperCase()}?`,
    );
  };

  const confirmChangeRole = async () => {
    if (!selectedProfile || changingRole) return;

    setChangingRole(true);

    try {
      const { error } = await supabase.rpc("admin_update_user_role", {
        target_user_id: selectedProfile.id,
        new_role: newRole,
      });

      if (error) throw error;

      setCustomModal((prev) => ({ ...prev, visible: false }));
      await loadDashboard();

      showModal(
        "success",
        "Berhasil!",
        `Role ${selectedProfile.email} berhasil diubah menjadi ${newRole.toUpperCase()}.`,
      );

      setSelectedProfile(null);
    } catch (error: any) {
      showModal(
        "error",
        "Gagal Mengubah Role",
        error.message || "Terjadi kesalahan saat mengubah role pengguna.",
      );
    } finally {
      setChangingRole(false);
    }
  };

  if (isLoading) return null;
  if (!user) return <Redirect href="/auth" />;
  if (role !== "admin") return <Redirect href="/" />;

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Admin Dashboard</Text>
      <Text style={styles.subtitle}>Selamat datang, Administrator!</Text>

      {loadingData && profiles.length === 0 ? (
        <ActivityIndicator size="large" color="#6D9BC3" />
      ) : (
        <>
          <Text style={styles.sectionTitle}>Statistik Pengguna</Text>

          <View style={styles.statsRow}>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Total Pengguna</Text>
              <Text style={styles.total}>{statistics.totalUsers}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Admin</Text>
              <Text style={styles.total}>{statistics.totalAdmins}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>User</Text>
              <Text style={styles.total}>{statistics.totalRegularUsers}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Statistik Penggunaan</Text>

          <View style={styles.statsRow}>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Total Pakaian</Text>
              <Text style={styles.total}>{statistics.totalWardrobe}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Outfit Tersimpan</Text>
              <Text style={styles.total}>{statistics.totalOutfits}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Pengingat</Text>
              <Text style={styles.total}>{statistics.totalReminders}</Text>
            </View>
          </View>

          <View style={styles.managementHeader}>
            <Text style={styles.sectionTitle}>Manajemen Pengguna</Text>
            <Pressable onPress={loadDashboard} disabled={loadingData}>
              <Text style={styles.refreshText}>Refresh</Text>
            </Pressable>
          </View>
        </>
      )}

      {!loadingData && (
        <FlatList
          data={profiles}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={loadingData}
              onRefresh={loadDashboard}
            />
          }
          contentContainerStyle={{ paddingBottom: 30 }}
          renderItem={({ item }) => (
            <View style={styles.userCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.email}>{item.email || "Tanpa email"}</Text>
                <Text style={styles.id}>ID: {item.id.slice(0, 8)}...</Text>
                <Text
                  style={[
                    styles.role,
                    item.role === "admin" ? styles.adminRole : styles.userRole,
                  ]}
                >
                  {item.role.toUpperCase()}
                </Text>
              </View>

              {item.id !== user.id && (
                <Pressable
                  style={styles.changeButton}
                  onPress={() => changeRole(item)}
                >
                  <Text style={styles.changeButtonText}>Ubah Role</Text>
                </Pressable>
              )}
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>Belum ada data pengguna.</Text>
          }
        />
      )}

      {/* CUSTOM MODAL */}
      <Modal
        visible={customModal.visible}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View
              style={[
                styles.modalIcon,
                customModal.type === "success"
                  ? styles.successIcon
                  : customModal.type === "error"
                    ? styles.errorIcon
                    : styles.confirmIcon,
              ]}
            >
              <Text style={styles.modalIconText}>
                {customModal.type === "success"
                  ? "✓"
                  : customModal.type === "error"
                    ? "!"
                    : "?"}
              </Text>
            </View>

            <Text style={styles.modalTitle}>{customModal.title}</Text>
            <Text style={styles.modalMessage}>{customModal.message}</Text>

            {customModal.type === "confirm" ? (
              <View style={styles.modalButtons}>
                <Pressable
                  style={styles.cancelButton}
                  onPress={closeModal}
                  disabled={changingRole}
                >
                  <Text style={styles.cancelButtonText}>Batal</Text>
                </Pressable>

                <Pressable
                  style={styles.confirmButton}
                  onPress={confirmChangeRole}
                  disabled={changingRole}
                >
                  {changingRole ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.confirmButtonText}>Ya, Ubah</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <Pressable style={styles.successButton} onPress={closeModal}>
                <Text style={styles.confirmButtonText}>Mengerti</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F9FC",
    padding: 20,
    paddingTop: 55,
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#26384A",
  },
  subtitle: {
    fontSize: 14,
    color: "#718096",
    marginTop: 6,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#26384A",
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
  },
  cardLabel: {
    color: "#718096",
    fontSize: 11,
  },
  total: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#6D9BC3",
    marginTop: 8,
  },
  managementHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  refreshText: {
    color: "#6D9BC3",
    fontWeight: "600",
    marginBottom: 12,
  },
  userCard: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  email: {
    fontSize: 13,
    fontWeight: "600",
    color: "#26384A",
  },
  id: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 4,
  },
  role: {
    fontSize: 10,
    fontWeight: "bold",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    overflow: "hidden",
    alignSelf: "flex-start",
    marginTop: 7,
  },
  adminRole: {
    color: "#2563EB",
    backgroundColor: "#DBEAFE",
  },
  userRole: {
    color: "#475569",
    backgroundColor: "#E2E8F0",
  },
  changeButton: {
    backgroundColor: "#6D9BC3",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  changeButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "bold",
  },
  empty: {
    textAlign: "center",
    color: "#718096",
    marginTop: 20,
  },

  // Custom modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(20, 35, 55, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 25,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  modalIcon: {
    width: 65,
    height: 65,
    borderRadius: 33,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  confirmIcon: {
    backgroundColor: "#E8F1FA",
  },
  successIcon: {
    backgroundColor: "#DCFCE7",
  },
  errorIcon: {
    backgroundColor: "#FEE2E2",
  },
  modalIconText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#397DB5",
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#26384A",
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 14,
    color: "#718096",
    textAlign: "center",
    lineHeight: 22,
    marginTop: 10,
    marginBottom: 25,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  cancelButton: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#64748B",
    fontWeight: "bold",
  },
  confirmButton: {
    flex: 1,
    backgroundColor: "#6D9BC3",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  successButton: {
    width: "100%",
    backgroundColor: "#6D9BC3",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  confirmButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
});
