import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Platform } from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

interface SavedOutfit {
  id: string;
  name: string;
  items: {
    id: string;
    name: string;
    category: string;
    imageUri?: string;
  }[];
}

interface EventReminder {
  id: string;
  event_name: string;
  event_date: string;
  event_time: string | null;
  event_location: string | null;
  saved_outfit_id: string | null;
  outfit_name: string | null;
  outfit_items: SavedOutfit["items"];
  notification_id: string | null;
  reminder_enabled: boolean;
  status: "upcoming" | "completed" | "cancelled";

  reminder_date: string | null;
  reminder_time: string | null;
  reminder_interval_hours: number;
}

const formatDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatDisplayDate = (date: string) => {
  return new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const formatTime = (time: string | null) => {
  if (!time) return "-";
  return time.slice(0, 5);
};

export default function NotificationsScreen() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [appModal, setAppModal] = useState({
    visible: false,
    title: "",
    message: "",
    type: "info" as "info" | "success" | "error" | "confirm",
    onConfirm: null as (() => void) | null,
  });

  const [modalLoading, setModalLoading] = useState(false);

  const showAppModal = (
    title: string,
    message: string,
    type: "info" | "success" | "error" | "confirm" = "info",
    onConfirm?: () => void,
  ) => {
    setAppModal({
      visible: true,
      title,
      message,
      type,
      onConfirm: onConfirm ?? null,
    });
  };

  const closeAppModal = () => {
    if (modalLoading) return;
    setAppModal((prev) => ({ ...prev, visible: false }));
  };

  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState(new Date());
  const [eventTime, setEventTime] = useState(new Date());
  const [eventLocation, setEventLocation] = useState("");

  const [reminderDate, setReminderDate] = useState(new Date());
  const [reminderTime, setReminderTime] = useState(new Date());
  const [reminderIntervalHours, setReminderIntervalHours] = useState("4");

  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [selectedOutfit, setSelectedOutfit] = useState<SavedOutfit | null>(
    null,
  );

  const [events, setEvents] = useState<EventReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [pickerMode, setPickerMode] = useState<
    "date" | "time" | "reminderDate" | "reminderTime" | null
  >(null);
  const [showForm, setShowForm] = useState(false);

  const [status, setStatus] = useState("");

  // Meminta izin notifikasi
  const requestPermission = async () => {
    if (Platform.OS === "web") {
      Alert.alert(
        "Perangkat Tidak Didukung",
        "Silakan gunakan aplikasi FitMatch di perangkat Android atau iPhone.",
      );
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
      Alert.alert(
        "Izin Ditolak",
        "Aktifkan izin notifikasi agar pengingat acara dapat berfungsi.",
      );
      return false;
    }

    // Daftarkan tombol aksi notifikasi
    await Notifications.setNotificationCategoryAsync("FITMATCH_EVENT", [
      {
        identifier: "CONTINUE_REMINDER",
        buttonTitle: "Lanjutkan",
        options: {
          opensAppToForeground: true,
        },
      },
      {
        identifier: "STOP_REMINDER",
        buttonTitle: "Hentikan",
        options: {
          opensAppToForeground: true,
          isDestructive: true,
        },
      },
    ]);

    return true;
  };

  // Mengambil outfit tersimpan dari Supabase
  const fetchSavedOutfits = useCallback(async () => {
    if (!user?.id) return;

    const { data, error } = await supabase
      .from("saved_outfits")
      .select("id,name,items")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    setSavedOutfits((data || []) as SavedOutfit[]);
  }, [user?.id]);

  // Mengambil daftar acara
  const fetchEvents = useCallback(async () => {
    if (!user?.id) return;

    const { data, error } = await supabase
      .from("event_reminders")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "upcoming")
      .order("event_date", { ascending: true });

    if (error) throw error;

    setEvents((data || []) as EventReminder[]);
  }, [user?.id]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      await Promise.all([fetchSavedOutfits(), fetchEvents()]);
    } catch (error: any) {
      console.error("Gagal memuat data:", error);
      setStatus(error.message || "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, [fetchSavedOutfits, fetchEvents]);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setLoading(false);
      return;
    }

    loadData();
  }, [authLoading, user?.id, loadData]);

  // Menentukan waktu pengingat otomatis
  const getReminderDate = (eventDateValue: Date, eventTimeValue: Date) => {
    const eventStart = new Date(eventDateValue);
    eventStart.setHours(
      eventTimeValue.getHours(),
      eventTimeValue.getMinutes(),
      0,
      0,
    );

    const now = new Date();

    if (eventStart <= now) {
      throw new Error("Tanggal dan jam acara harus berada di masa depan.");
    }

    // Default: satu hari sebelum acara pukul 19.00
    const reminder = new Date(eventDateValue);
    reminder.setDate(reminder.getDate() - 1);
    reminder.setHours(19, 0, 0, 0);

    // Jika waktu H-1 sudah lewat, pindahkan ke hari acara pukul 08.00
    if (reminder <= now) {
      reminder.setTime(eventDateValue.getTime());
      reminder.setHours(8, 0, 0, 0);
    }

    // Jika pengingat pagi melewati jam acara, jadwalkan satu jam sebelumnya
    if (reminder >= eventStart) {
      reminder.setTime(eventStart.getTime() - 60 * 60 * 1000);
    }

    if (reminder <= now) {
      throw new Error(
        "Acara terlalu dekat untuk dijadwalkan. Pilih waktu acara yang lebih jauh.",
      );
    }

    return { reminder, eventStart };
  };

  const handleDateTimeChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    if (event.type === "dismissed" || !selectedDate) {
      setPickerMode(null);
      return;
    }

    switch (pickerMode) {
      case "date":
        setEventDate(selectedDate);
        break;
      case "time":
        setEventTime(selectedDate);
        break;
      case "reminderDate":
        setReminderDate(selectedDate);
        break;
      case "reminderTime":
        setReminderTime(selectedDate);
        break;
    }

    if (Platform.OS === "android") {
      setPickerMode(null);
    }
  };

  // Menyimpan acara dan menjadwalkan notifikasi

  const handleCreateEvent = async () => {
    if (!user?.id) {
      Alert.alert("Login Diperlukan", "Silakan login terlebih dahulu.");
      return;
    }

    if (!eventName.trim()) {
      Alert.alert("Nama Acara", "Masukkan nama acara terlebih dahulu.");
      return;
    }

    if (!selectedOutfit) {
      Alert.alert("Outfit", "Pilih outfit yang ingin digunakan.");
      return;
    }

    if (!eventLocation.trim()) {
      Alert.alert("Lokasi", "Masukkan lokasi acara.");
      return;
    }

    if (selectedOutfit.items.length === 0) {
      Alert.alert("Outfit Kosong", "Outfit yang dipilih tidak memiliki item.");
      return;
    }

    // Menggabungkan tanggal dan jam acara
    const eventStart = new Date(eventDate);
    eventStart.setHours(eventTime.getHours(), eventTime.getMinutes(), 0, 0);

    // Menggabungkan tanggal dan jam pengingat pertama
    const firstReminder = new Date(reminderDate);
    firstReminder.setHours(
      reminderTime.getHours(),
      reminderTime.getMinutes(),
      0,
      0,
    );

    // Validasi jadwal
    if (eventStart <= new Date()) {
      Alert.alert(
        "Jadwal Tidak Valid",
        "Tanggal dan jam acara harus berada di masa depan.",
      );
      return;
    }

    if (firstReminder <= new Date()) {
      Alert.alert(
        "Jadwal Tidak Valid",
        "Waktu pengingat pertama harus berada di masa depan.",
      );
      return;
    }

    if (firstReminder >= eventStart) {
      Alert.alert(
        "Jadwal Tidak Valid",
        "Pengingat pertama harus dijadwalkan sebelum acara dimulai.",
      );
      return;
    }

    const interval = Number(reminderIntervalHours);

    if (![1, 2, 3, 4, 6, 12, 24].includes(interval)) {
      Alert.alert(
        "Interval Tidak Valid",
        "Pilih interval pengingat yang tersedia.",
      );
      return;
    }

    let eventId: string | null = null;
    let notificationId: string | null = null;

    try {
      setSubmitting(true);

      const permission = await requestPermission();
      if (!permission) return;

      // Simpan acara terlebih dahulu ke Supabase
      const { data: insertedEvent, error: insertError } = await supabase
        .from("event_reminders")
        .insert({
          user_id: user.id,
          event_name: eventName.trim(),
          event_date: formatDate(eventDate),
          event_time: `${String(eventTime.getHours()).padStart(2, "0")}:${String(
            eventTime.getMinutes(),
          ).padStart(2, "0")}:00`,
          event_location: eventLocation.trim(),

          saved_outfit_id: selectedOutfit.id,
          outfit_name: selectedOutfit.name,
          outfit_items: selectedOutfit.items,

          reminder_date: formatDate(reminderDate),
          reminder_time: `${String(reminderTime.getHours()).padStart(2, "0")}:${String(
            reminderTime.getMinutes(),
          ).padStart(2, "0")}:00`,
          reminder_interval_hours: Number(reminderIntervalHours),

          reminder_enabled: true,
          status: "upcoming",
        })
        .select("id")
        .single();

      if (insertError) throw insertError;

      eventId = insertedEvent.id;

      // Jadwalkan notifikasi pertama
      notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: `FitMatch 👕 ${eventName.trim()}`,
          body: `Waktunya mempersiapkan outfit ${selectedOutfit.name} untuk acaramu!`,
          sound: true,

          categoryIdentifier: "FITMATCH_EVENT",

          data: {
            screen: "/notifications",
            eventId: eventId,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: firstReminder,
        },
      });

      // Simpan ID notifikasi ke Supabase
      const { error: updateError } = await supabase
        .from("event_reminders")
        .update({
          notification_id: notificationId,
        })
        .eq("id", eventId)
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      // Reset form setelah berhasil
      setEventName("");
      setEventLocation("");
      setSelectedOutfit(null);
      setEventDate(new Date());
      setEventTime(new Date());
      setReminderDate(new Date());
      setReminderTime(new Date());
      setReminderIntervalHours("4");

      setShowForm(false);
      setPickerMode(null);
      setStatus("Acara dan pengingat berhasil disimpan!");

      await fetchEvents();
    } catch (error: any) {
      console.error("Gagal membuat acara:", error);

      // Bersihkan notifikasi jika proses penyimpanan gagal
      if (notificationId) {
        await Notifications.cancelScheduledNotificationAsync(
          notificationId,
        ).catch(console.error);
      }

      // Hapus data acara jika proses berikutnya gagal
      if (eventId) {
        await supabase
          .from("event_reminders")
          .delete()
          .eq("id", eventId)
          .eq("user_id", user.id);
      }

      Alert.alert(
        "Gagal Menyimpan",
        error.message || "Terjadi kesalahan saat menyimpan acara.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Membatalkan pengingat untuk satu acara

  const handleCancelReminder = (event: EventReminder) => {
    showAppModal(
      "Batalkan Pengingat?",
      `Apakah kamu yakin ingin membatalkan pengingat untuk "${event.event_name}"?`,
      "confirm",
      async () => {
        try {
          if (event.notification_id) {
            try {
              await Notifications.cancelScheduledNotificationAsync(
                event.notification_id,
              );
            } catch (error) {
              console.log("Notifikasi sudah tidak terjadwal:", error);
            }
          }

          const { error } = await supabase
            .from("event_reminders")
            .update({
              notification_id: null,
              reminder_enabled: false,
              status: "cancelled",
            })
            .eq("id", event.id)
            .eq("user_id", user?.id);

          if (error) throw error;

          setAppModal((prev) => ({ ...prev, visible: false }));

          await fetchEvents();

          showAppModal(
            "Berhasil!",
            `Pengingat "${event.event_name}" berhasil dibatalkan.`,
            "success",
          );
        } catch (error: any) {
          setAppModal((prev) => ({ ...prev, visible: false }));

          showAppModal(
            "Gagal!",
            error.message || "Gagal membatalkan pengingat.",
            "error",
          );
        }
      },
    );
  };

  // Tes notifikasi langsung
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

      setStatus("Notifikasi tes berhasil dikirim!");
    } catch (error) {
      console.error(error);
      setStatus("Gagal mengirim notifikasi.");
    }
  };

  const handlePickerChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    if (Platform.OS === "android") {
      setPickerMode(null);
    }

    if (event.type === "dismissed" || !selectedDate) return;

    if (pickerMode === "date") {
      setEventDate(selectedDate);
    } else {
      setEventTime(selectedDate);
    }
  };

  if (authLoading || loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E3A8A" />
        <Text style={styles.loadingText}>Memuat Outfit Reminder...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.emptyText}>Silakan login terlebih dahulu.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Outfit Reminder 👕</Text>
      <Text style={styles.subtitle}>
        Atur outfit untuk acara spesialmu dan jangan sampai lupa!
      </Text>

      <Pressable
        style={styles.button}
        onPress={() => {
          setShowForm((prev) => !prev);
          setStatus("");
        }}
      >
        <Text style={styles.buttonText}>
          {showForm ? "Tutup Form" : "+ Tambah Acara"}
        </Text>
      </Pressable>

      {showForm && (
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Informasi Acara</Text>

          <Text style={styles.label}>Nama Acara</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Dinner bersama teman"
            value={eventName}
            onChangeText={setEventName}
          />

          <Text style={styles.label}>Tanggal Acara</Text>

          <Pressable
            style={styles.dateButton}
            onPress={() => setPickerMode("date")}
          >
            <Text style={styles.dateButtonText}>
              {eventDate.toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </Text>
            <Text style={styles.dateIcon}>📅</Text>
          </Pressable>

          {pickerMode === "date" && (
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={eventDate}
                mode="date"
                display="compact"
                themeVariant="light"
                accentColor="#243F8B"
                onChange={handleDateTimeChange}
                minimumDate={new Date()}
              />

              <Pressable
                style={styles.pickerDone}
                onPress={() => setPickerMode(null)}
              >
                <Text style={styles.pickerDoneText}>Selesai</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.label}>Jam Acara</Text>

          <Pressable
            style={styles.dateButton}
            onPress={() => setPickerMode("time")}
          >
            <Text style={styles.dateButtonText}>
              {eventTime.toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })}
            </Text>
            <Text style={styles.dateIcon}>🕒</Text>
          </Pressable>

          {pickerMode === "time" && (
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={eventTime}
                mode="time"
                display="compact"
                themeVariant="light"
                accentColor="#243F8B"
                onChange={handleDateTimeChange}
              />

              <Pressable
                style={styles.pickerDone}
                onPress={() => setPickerMode(null)}
              >
                <Text style={styles.pickerDoneText}>Selesai</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.label}>Lokasi Acara</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Cafe di Malang"
            value={eventLocation}
            onChangeText={setEventLocation}
          />

          <Text style={styles.sectionTitle}>Jadwal Pengingat</Text>

          <Text style={styles.label}>Tanggal Pengingat Pertama</Text>

          <Pressable
            style={styles.dateButton}
            onPress={() => setPickerMode("reminderDate")}
          >
            <Text style={styles.dateButtonText}>
              {reminderDate.toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </Text>
            <Text style={styles.dateIcon}>📅</Text>
          </Pressable>

          {pickerMode === "reminderDate" && (
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={reminderDate}
                mode="date"
                display="compact"
                themeVariant="light"
                accentColor="#243F8B"
                onChange={handleDateTimeChange}
                minimumDate={new Date()}
              />

              <Pressable
                style={styles.pickerDone}
                onPress={() => setPickerMode(null)}
              >
                <Text style={styles.pickerDoneText}>Selesai</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.label}>Jam Pengingat Pertama</Text>

          <Pressable
            style={styles.dateButton}
            onPress={() => setPickerMode("reminderTime")}
          >
            <Text style={styles.dateButtonText}>
              {reminderTime.toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })}
            </Text>
            <Text style={styles.dateIcon}>🕒</Text>
          </Pressable>

          {pickerMode === "reminderTime" && (
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={reminderTime}
                mode="time"
                display="compact"
                themeVariant="light"
                accentColor="#243F8B"
                onChange={handleDateTimeChange}
              />

              <Pressable
                style={styles.pickerDone}
                onPress={() => setPickerMode(null)}
              >
                <Text style={styles.pickerDoneText}>Selesai</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.label}>Ulangi Pengingat Setiap</Text>

          <View style={styles.intervalRow}>
            {[1, 2, 3, 4, 6, 12, 24].map((hours) => {
              const selected = reminderIntervalHours === String(hours);

              return (
                <Pressable
                  key={hours}
                  style={[
                    styles.intervalOption,
                    selected && styles.intervalSelected,
                  ]}
                  onPress={() => setReminderIntervalHours(String(hours))}
                >
                  <Text
                    style={[
                      styles.intervalText,
                      selected && styles.intervalSelectedText,
                    ]}
                  >
                    {hours} jam
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.reminderInfoText}>
            Pengingat pertama akan muncul pada jadwal yang kamu pilih. Setelah
            notifikasi muncul, tekan Lanjutkan untuk menjadwalkan pengingat
            berikutnya.
          </Text>

          <Text style={styles.sectionTitle}>Pilih Outfit Tersimpan</Text>

          {savedOutfits.length === 0 ? (
            <Text style={styles.emptyText}>
              Belum ada outfit tersimpan. Buat dan simpan outfit terlebih dahulu
              melalui halaman Match.
            </Text>
          ) : (
            savedOutfits.map((outfit) => {
              const selected = selectedOutfit?.id === outfit.id;

              return (
                <Pressable
                  key={outfit.id}
                  style={[styles.outfitItem, selected && styles.selectedOutfit]}
                  onPress={() => setSelectedOutfit(selected ? null : outfit)}
                >
                  <View style={styles.outfitInfo}>
                    <Text style={styles.outfitName}>{outfit.name}</Text>
                    <Text style={styles.outfitDescription}>
                      {outfit.items?.length || 0} item pakaian
                    </Text>
                    <Text style={styles.outfitDescription}>
                      {outfit.items?.map((item) => item.name).join(", ")}
                    </Text>
                  </View>
                  <Text style={styles.check}>{selected ? "✓" : "○"}</Text>
                </Pressable>
              );
            })
          )}

          <View style={styles.reminderInfo}>
            <Text style={styles.reminderInfoTitle}>Pengingat Otomatis</Text>
            <Text style={styles.reminderInfoText}>
              Sistem akan mengirim notifikasi H-1 pukul 19.00. Jika waktu
              tersebut sudah lewat, pengingat akan dijadwalkan pada hari acara
              pukul 08.00 atau satu jam sebelum acara jika diperlukan.
            </Text>
          </View>

          <Pressable
            style={[styles.button, submitting && styles.disabledButton]}
            onPress={handleCreateEvent}
            disabled={submitting}
          >
            <Text style={styles.buttonText}>
              {submitting ? "Menyimpan..." : "Simpan Acara & Pengingat"}
            </Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.sectionTitle}>Daftar Acara Saya</Text>

      {events.length === 0 ? (
        <Text style={styles.emptyText}>
          Belum ada acara. Tekan Tambah Acara untuk membuat pengingat.
        </Text>
      ) : (
        events.map((event) => (
          <View key={event.id} style={styles.eventCard}>
            <View style={styles.eventHeader}>
              <Text style={styles.eventName}>{event.event_name}</Text>
              <View
                style={[
                  styles.statusBadge,
                  event.status === "cancelled" && styles.cancelledBadge,
                  event.status === "completed" && styles.completedBadge,
                ]}
              >
                <Text style={styles.statusBadgeText}>
                  {event.status === "cancelled"
                    ? "Dibatalkan"
                    : event.status === "completed"
                      ? "Selesai"
                      : "Aktif"}
                </Text>
              </View>
            </View>

            <Text style={styles.eventDetail}>
              📅 {formatDisplayDate(event.event_date)}
            </Text>
            <Text style={styles.eventDetail}>
              🕒 {formatTime(event.event_time)}
            </Text>
            <Text style={styles.eventDetail}>
              📍 {event.event_location || "-"}
            </Text>
            <Text style={styles.eventDetail}>
              👕 {event.outfit_name || "Outfit tidak tersedia"}
            </Text>
            {event.reminder_date && (
              <Text style={styles.eventDetail}>
                🔔 Pengingat pertama: {formatDisplayDate(event.reminder_date)}
                {event.reminder_time
                  ? ` pukul ${formatTime(event.reminder_time)}`
                  : ""}
              </Text>
            )}

            <Text style={styles.eventDetail}>
              🔁 Interval pengingat: {event.reminder_interval_hours} jam
            </Text>

            {event.outfit_items?.length > 0 && (
              <Text style={styles.eventItems}>
                {event.outfit_items.map((item) => item.name).join(", ")}
              </Text>
            )}

            {event.reminder_enabled && event.status === "upcoming" ? (
              <Pressable
                style={styles.cancelButton}
                onPress={() => handleCancelReminder(event)}
              >
                <Text style={styles.buttonText}>Batalkan Pengingat</Text>
              </Pressable>
            ) : (
              <Text style={styles.cancelledText}>Pengingat tidak aktif.</Text>
            )}
          </View>
        ))
      )}

      <Pressable style={styles.refreshButton} onPress={loadData}>
        <Text style={styles.refreshText}>↻ Muat Ulang Data</Text>
      </Pressable>

      {status !== "" && (
        <View style={styles.statusCard}>
          <Text style={styles.statusIcon}>✓</Text>
          <Text style={styles.statusText}>{status}</Text>
        </View>
      )}

      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backText}>← Kembali</Text>
      </Pressable>

      <Modal
        visible={appModal.visible}
        transparent
        animationType="fade"
        onRequestClose={closeAppModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View
              style={[
                styles.modalIcon,
                appModal.type === "success" && styles.modalSuccessIcon,
                appModal.type === "error" && styles.modalErrorIcon,
              ]}
            >
              <Text style={styles.modalIconText}>
                {appModal.type === "success"
                  ? "✓"
                  : appModal.type === "error"
                    ? "!"
                    : appModal.type === "confirm"
                      ? "?"
                      : "i"}
              </Text>
            </View>

            <Text style={styles.modalTitle}>{appModal.title}</Text>
            <Text style={styles.modalMessage}>{appModal.message}</Text>

            {appModal.type === "confirm" ? (
              <View style={styles.modalButtonRow}>
                <Pressable
                  style={styles.modalCancelButton}
                  onPress={closeAppModal}
                  disabled={modalLoading}
                >
                  <Text style={styles.modalCancelText}>Tidak</Text>
                </Pressable>

                <Pressable
                  style={styles.modalConfirmButton}
                  disabled={modalLoading}
                  onPress={async () => {
                    if (!appModal.onConfirm) return;

                    setModalLoading(true);
                    try {
                      await appModal.onConfirm();
                    } finally {
                      setModalLoading(false);
                    }
                  }}
                >
                  {modalLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalConfirmText}>Ya, Lanjutkan</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={styles.modalConfirmButton}
                onPress={closeAppModal}
              >
                <Text style={styles.modalConfirmText}>Mengerti</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    gap: 12,
  },
  loadingText: {
    color: "#64748B",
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
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E3A8A",
    marginTop: 22,
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 7,
    marginTop: 12,
  },
  input: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    padding: 14,
    color: "#1E293B",
    backgroundColor: "#FFFFFF",
  },
  button: {
    backgroundColor: "#1E3A8A",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 12,
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    textAlign: "center",
  },
  formCard: {
    marginTop: 18,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    backgroundColor: "#F8FAFC",
  },
  dateButton: {
    height: 58,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  dateButtonText: {
    fontSize: 16,
    color: "#1E293B",
    fontWeight: "600",
  },

  dateIcon: {
    fontSize: 20,
  },

  pickerContainer: {
    backgroundColor: "#F1F5F9",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    padding: 12,
    marginBottom: 16,
    alignItems: "center",
  },

  pickerDone: {
    backgroundColor: "#243F8B",
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 10,
    alignSelf: "flex-end",
    marginTop: 8,
  },

  pickerDoneText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  outfitItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    backgroundColor: "#FFFFFF",
  },
  selectedOutfit: {
    borderColor: "#1E3A8A",
    backgroundColor: "#EFF6FF",
  },
  outfitInfo: {
    flex: 1,
    paddingRight: 10,
  },
  outfitName: {
    color: "#1E293B",
    fontWeight: "700",
    fontSize: 15,
  },
  outfitDescription: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 4,
  },
  check: {
    color: "#1E3A8A",
    fontSize: 22,
    fontWeight: "800",
  },
  reminderInfo: {
    backgroundColor: "#EFF6FF",
    padding: 14,
    borderRadius: 10,
    marginTop: 18,
  },
  reminderInfoTitle: {
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 5,
  },
  reminderInfoText: {
    color: "#475569",
    fontSize: 12,
    lineHeight: 19,
  },
  emptyText: {
    color: "#64748B",
    marginBottom: 12,
    lineHeight: 20,
  },
  eventCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    marginBottom: 14,
    backgroundColor: "#FFFFFF",
  },
  eventHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  eventName: {
    flex: 1,
    fontSize: 17,
    fontWeight: "800",
    color: "#1E3A8A",
  },
  statusBadge: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  cancelledBadge: {
    backgroundColor: "#FEE2E2",
  },
  completedBadge: {
    backgroundColor: "#DBEAFE",
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
  },
  eventDetail: {
    fontSize: 13,
    color: "#475569",
    marginBottom: 7,
  },
  eventItems: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  cancelButton: {
    backgroundColor: "#EF4444",
    padding: 13,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 12,
  },
  cancelledText: {
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 10,
  },
  refreshButton: {
    alignSelf: "center",
    borderWidth: 1.5,
    borderColor: "#1E3A8A",
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 20,
    backgroundColor: "#FFFFFF",
  },
  refreshText: {
    color: "#1E3A8A",
    fontWeight: "700",
    fontSize: 14,
  },
  testButton: {
    backgroundColor: "#475569",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 12,
  },

  statusCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    padding: 14,
    borderRadius: 12,
    marginTop: 18,
    gap: 10,
  },
  statusIcon: {
    color: "#16A34A",
    fontSize: 20,
    fontWeight: "800",
  },
  statusText: {
    flex: 1,
    color: "#166534",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },

  status: {
    marginTop: 16,
    color: "#1E3A8A",
    textAlign: "center",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginTop: 25,
  },
  backButton: {
    backgroundColor: "#1E3A8A",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 25,
    marginBottom: 15,
  },

  backText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },

  intervalRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
    marginBottom: 12,
  },

  intervalOption: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
  },

  intervalSelected: {
    backgroundColor: "#1E3A8A",
    borderColor: "#1E3A8A",
  },

  intervalText: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "600",
  },

  intervalSelectedText: {
    color: "#FFFFFF",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 25,
    alignItems: "center",
    elevation: 10,
  },
  modalIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  modalSuccessIcon: {
    backgroundColor: "#DCFCE7",
  },
  modalErrorIcon: {
    backgroundColor: "#FEE2E2",
  },
  modalIconText: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#1E3A8A",
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#1E293B",
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 22,
    marginTop: 10,
    marginBottom: 24,
  },
  modalButtonRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
  modalCancelButton: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  modalCancelText: {
    color: "#64748B",
    fontWeight: "700",
  },
  modalConfirmButton: {
    width: "100%",
    backgroundColor: "#1E3A8A",
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalConfirmText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
});
