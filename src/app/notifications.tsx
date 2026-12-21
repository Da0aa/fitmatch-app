import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { useWardrobe } from "../context/WardrobeContext";

export default function NotificationsScreen() {
  const router = useRouter();
  const { wardrobeItems, isLoading } = useWardrobe();

  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [reminderDate, setReminderDate] = useState("");
  const [reminderTime, setReminderTime] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);

  const [notificationId, setNotificationId] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const selectedItems = wardrobeItems.filter((item) =>
    selectedItemIds.includes(item.id),
  );

  const toggleOutfitItem = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id)
        ? prev.filter((itemId) => itemId !== id)
        : [...prev, id],
    );
  };

  const hasTop = selectedItems.some((item) => item.category === "Tops");

  const hasBottom = selectedItems.some((item) => item.category === "Bottoms");

  // Meminta izin notifikasi
  const requestPermission = async () => {
    if (Platform.OS === "web") {
      setStatus("Silakan uji notifikasi melalui iPhone.");
      return false;
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "FitMatch Notifications",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    const { status: currentStatus } = await Notifications.getPermissionsAsync();

    let finalStatus = currentStatus;

    if (currentStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      setStatus("Izin notifikasi belum diberikan.");
      return false;
    }

    return true;
  };

  // Local notification langsung
  const sendInstantNotification = async () => {
    try {
      const permission = await requestPermission();
      if (!permission) return;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: "FitMatch 👕",
          body: "Jangan lupa siapkan outfit terbaikmu!",
          sound: true,
        },
        trigger: null,
      });

      setStatus("Notifikasi berhasil dikirim!");
    } catch (error) {
      console.error(error);
      setStatus("Gagal mengirim notifikasi.");
    }
  };

  // Membuat jadwal Outfit Reminder
  const scheduleOutfitReminder = async () => {
    if (!eventName.trim() || !eventDate || !reminderDate || !reminderTime) {
      setStatus("Lengkapi semua informasi acara dan pengingat.");
      return;
    }

    if (!hasTop || !hasBottom) {
      setStatus("Pilih minimal satu Tops dan satu Bottoms.");
      return;
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(reminderDate) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime)
    ) {
      setStatus("Format tanggal YYYY-MM-DD dan jam HH:mm.");
      return;
    }

    const [year, month, day] = reminderDate.split("-").map(Number);
    const [hour, minute] = reminderTime.split(":").map(Number);

    const scheduledDate = new Date(year, month - 1, day, hour, minute, 0);

    // Memastikan tanggal yang dimasukkan benar
    if (
      scheduledDate.getFullYear() !== year ||
      scheduledDate.getMonth() !== month - 1 ||
      scheduledDate.getDate() !== day
    ) {
      setStatus("Tanggal pengingat tidak valid.");
      return;
    }

    if (scheduledDate.getTime() <= Date.now()) {
      setStatus("Waktu pengingat harus berada di masa depan.");
      return;
    }

    const [eventYear, eventMonth, eventDay] = eventDate.split("-").map(Number);

    const validEventDate = new Date(eventYear, eventMonth - 1, eventDay);

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ||
      validEventDate.getFullYear() !== eventYear ||
      validEventDate.getMonth() !== eventMonth - 1 ||
      validEventDate.getDate() !== eventDay
    ) {
      setStatus("Tanggal acara tidak valid.");
      return;
    }

    if (scheduledDate >= validEventDate) {
      setStatus("Pengingat harus dijadwalkan sebelum tanggal acara.");
      return;
    }

    try {
      const permission = await requestPermission();
      if (!permission) return;

      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `FitMatch 👕 ${eventName}`,
          body: `Siapkan outfit: ${selectedItems
            .map((item) => item.name)
            .join(", ")} untuk acaramu!`,
          sound: true,
          data: {
            screen: "/notifications",
            eventName,
            outfitIds: selectedItems.map((item) => item.id),
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: scheduledDate,
        },
      });

      setNotificationId(id);
      setStatus("Outfit Reminder berhasil dijadwalkan!");
    } catch (error) {
      console.error(error);
      setStatus("Gagal menjadwalkan Outfit Reminder.");
    }
  };

  // Membatalkan jadwal
  const cancelNotification = async () => {
    if (!notificationId) {
      setStatus("Tidak ada pengingat yang perlu dibatalkan.");
      return;
    }

    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);

      setNotificationId(null);
      setStatus("Outfit Reminder berhasil dibatalkan!");
    } catch (error) {
      console.error(error);
      setStatus("Gagal membatalkan pengingat.");
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Outfit Reminder 👕</Text>

      <Text style={styles.subtitle}>
        Jadwalkan outfit untuk acara spesialmu.
      </Text>

      <Text style={styles.sectionTitle}>Informasi Acara</Text>

      <Text style={styles.label}>Nama acara</Text>
      <TextInput
        style={styles.input}
        placeholder="Contoh: Dinner bersama teman"
        value={eventName}
        onChangeText={setEventName}
      />

      <Text style={styles.label}>Tanggal acara</Text>
      <TextInput
        style={styles.input}
        placeholder="YYYY-MM-DD"
        value={eventDate}
        onChangeText={setEventDate}
      />

      <Text style={styles.sectionTitle}>Pilih Outfit</Text>

      {isLoading ? (
        <Text style={styles.emptyText}>Memuat Wardrobe...</Text>
      ) : wardrobeItems.length === 0 ? (
        <Text style={styles.emptyText}>
          Belum ada pakaian. Tambahkan pakaian melalui Wardrobe terlebih dahulu.
        </Text>
      ) : (
        ["Tops", "Bottoms", "Outer", "Shoes", "Accessories"].map((category) => {
          const categoryItems = wardrobeItems.filter(
            (item) => item.category === category,
          );

          if (categoryItems.length === 0) return null;

          return (
            <View key={category} style={{ marginBottom: 18 }}>
              <Text style={styles.sectionTitle}>{category}</Text>

              {categoryItems.map((item) => {
                const isSelected = selectedItemIds.includes(item.id);

                return (
                  <Pressable
                    key={item.id}
                    style={[styles.item, isSelected && styles.selectedItem]}
                    onPress={() => toggleOutfitItem(item.id)}
                  >
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.itemCategory}>{item.category}</Text>
                    </View>

                    <Text style={styles.check}>{isSelected ? "✓" : "○"}</Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })
      )}

      <Text style={styles.sectionTitle}>Jadwalkan Pengingat</Text>

      <Text style={styles.label}>Tanggal pengingat</Text>
      <TextInput
        style={styles.input}
        placeholder="YYYY-MM-DD"
        value={reminderDate}
        onChangeText={setReminderDate}
      />

      <Text style={styles.label}>Jam pengingat</Text>
      <TextInput
        style={styles.input}
        placeholder="20:00"
        value={reminderTime}
        onChangeText={setReminderTime}
      />

      <Pressable style={styles.button} onPress={scheduleOutfitReminder}>
        <Text style={styles.buttonText}>Jadwalkan Outfit Reminder</Text>
      </Pressable>

      <Pressable style={styles.cancelButton} onPress={cancelNotification}>
        <Text style={styles.buttonText}>Batalkan Pengingat</Text>
      </Pressable>

      <View style={styles.divider} />

      <Text style={styles.sectionTitle}>Local Notification</Text>

      <Pressable style={styles.button} onPress={() => router.push("/push")}>
        <Text style={styles.buttonText}>Buka Push Token</Text>
      </Pressable>

      <Pressable style={styles.testButton} onPress={sendInstantNotification}>
        <Text style={styles.buttonText}>Kirim Notifikasi Sekarang</Text>
      </Pressable>

      {status !== "" && <Text style={styles.status}>{status}</Text>}

      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backText}>Kembali</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  container: {
    padding: 24,
    paddingBottom: 50,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E3A8A",
    marginTop: 20,
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 7,
  },
  input: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    padding: 14,
    marginBottom: 15,
    color: "#1E293B",
  },
  item: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
  },
  selectedItem: {
    borderColor: "#1E3A8A",
    backgroundColor: "#EFF6FF",
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontWeight: "700",
    color: "#1E293B",
  },
  itemCategory: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 4,
  },
  check: {
    color: "#1E3A8A",
    fontSize: 22,
    fontWeight: "800",
  },
  emptyText: {
    color: "#64748B",
    marginBottom: 12,
  },
  button: {
    backgroundColor: "#1E3A8A",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 15,
  },
  cancelButton: {
    backgroundColor: "#EF4444",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 12,
  },
  testButton: {
    backgroundColor: "#475569",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    textAlign: "center",
  },
  status: {
    marginTop: 20,
    color: "#1E3A8A",
    textAlign: "center",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginTop: 25,
  },
  backButton: {
    marginTop: 25,
    padding: 12,
    alignItems: "center",
  },
  backText: {
    color: "#1E3A8A",
    fontWeight: "700",
  },
});
