import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { AuthProvider, useAuth } from "../context/AuthContext";
import { WardrobeProvider } from "../context/WardrobeContext";
import { supabase } from "../lib/supabase";

const REMINDER_CATEGORY = "FITMATCH_EVENT";
const ACTION_CONTINUE = "CONTINUE_REMINDER";
const ACTION_STOP = "STOP_REMINDER";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  const lastNotificationResponse = useRef<string | null>(null);
  const pendingNotificationResponse =
    useRef<Notifications.NotificationResponse | null>(null);

  // Mendaftarkan tombol aksi notifikasi
  useEffect(() => {
    const registerNotificationCategory = async () => {
      try {
        const result = await Notifications.setNotificationCategoryAsync(
          REMINDER_CATEGORY,
          [
            {
              identifier: ACTION_CONTINUE,
              buttonTitle: "Lanjutkan",
              options: {
                opensAppToForeground: true,
              },
            },
            {
              identifier: ACTION_STOP,
              buttonTitle: "Hentikan",
              options: {
                isDestructive: true,
                opensAppToForeground: true,
              },
            },
          ],
        );

        console.log("Kategori berhasil didaftarkan:", result);

        const categories = await Notifications.getNotificationCategoriesAsync();

        console.log("Daftar kategori:", categories);
      } catch (error) {
        console.error("Gagal mendaftarkan kategori:", error);
      }
    };

    registerNotificationCategory();
  }, []);

  // Menerima notifikasi ketika aplikasi sedang terbuka
  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log(
          "Foreground Notification Received:",
          notification.request.content,
        );
      },
    );

    return () => subscription.remove();
  }, []);

  // Menangani klik notifikasi dan tombol aksinya
  useEffect(() => {
    const handleNotificationResponse = async (
      response: Notifications.NotificationResponse,
    ) => {
      const notificationId = response.notification.request.identifier;
      const actionIdentifier = response.actionIdentifier;

      // Mencegah respons yang sama diproses dua kali
      const responseKey = `${notificationId}:${actionIdentifier}`;

      if (lastNotificationResponse.current === responseKey) return;
      lastNotificationResponse.current = responseKey;

      const data = response.notification.request.content.data;
      const eventId = data?.eventId;

      // Jika user hanya mengetuk notifikasi, buka halaman Notifications
      if (actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        if (
          data?.screen === "notifications" ||
          data?.screen === "/notifications"
        ) {
          router.push("/notifications");
        }
        return;
      }

      if (
        actionIdentifier !== ACTION_CONTINUE &&
        actionIdentifier !== ACTION_STOP
      ) {
        return;
      }

      if (typeof eventId !== "string") {
        console.error("Event ID tidak ditemukan pada notifikasi.");
        return;
      }

      try {
        if (isLoading || !user?.id) {
          console.log("Sesi login belum siap, aksi akan menunggu.");
          return;
        }

        if (isLoading || !user?.id) {
          pendingNotificationResponse.current = response;
          console.log("Respons notifikasi menunggu sesi login...");
          return;
        }

        const currentUserId = user.id;

        // Ambil data acara dari Supabase
        const { data: event, error } = await supabase
          .from("event_reminders")
          .select("*")
          .eq("id", eventId)
          .eq("user_id", currentUserId)
          .single();

        if (error) throw error;

        if (!event || event.status !== "upcoming" || !event.reminder_enabled) {
          return;
        }

        // TOMBOL HENTIKAN
        if (actionIdentifier === ACTION_STOP) {
          const { error: updateError } = await supabase
            .from("event_reminders")
            .update({
              notification_id: null,
              reminder_enabled: false,
              status: "cancelled",
            })
            .eq("id", eventId)
            .eq("user_id", currentUserId);

          if (updateError) throw updateError;

          return;
        }

        // TOMBOL LANJUTKAN
        console.log("TOMBOL LANJUTKAN DITEKAN");
        console.log("USER:", user?.id);
        console.log("EVENT ID:", eventId);

        const intervalHours = Number(event.reminder_interval_hours || 4);

        const nextReminder = new Date(
          Date.now() + intervalHours * 60 * 60 * 1000,
        );

        // Gabungkan tanggal dan jam acara
        const eventStart = new Date(
          `${event.event_date}T${event.event_time || "23:59:00"}`,
        );

        // Jika acara sudah dimulai, hentikan pengingat
        if (eventStart <= new Date()) {
          const { error: updateError } = await supabase
            .from("event_reminders")
            .update({
              notification_id: null,
              reminder_enabled: false,
              status: "completed",
            })
            .eq("id", eventId)
            .eq("user_id", currentUserId);

          if (updateError) throw updateError;

          return;
        }

        // Jangan jadwalkan pengingat jika waktunya melewati acara
        if (nextReminder >= eventStart) {
          const { error: updateError } = await supabase
            .from("event_reminders")
            .update({
              notification_id: null,
              reminder_enabled: false,
            })
            .eq("id", eventId)
            .eq("user_id", currentUserId);

          if (updateError) throw updateError;

          return;
        }

        // Jadwalkan notifikasi berikutnya
        const newNotificationId = await Notifications.scheduleNotificationAsync(
          {
            content: {
              title: `FitMatch 👕 ${event.event_name}`,
              body: `Jangan lupa siapkan outfit ${event.outfit_name || "pilihanmu"}!`,
              sound: true,
              categoryIdentifier: "FITMATCH_EVENT",
              data: {
                screen: "/notifications",
                eventId: eventId,
              },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: nextReminder,
            },
          },
        );

        console.log(
          "NOTIFIKASI KEDUA BERHASIL DIJADWALKAN:",
          newNotificationId,
        );
        console.log("WAKTU NOTIFIKASI KEDUA:", nextReminder);

        // Simpan ID notifikasi terbaru
        const { error: updateError } = await supabase
          .from("event_reminders")
          .update({
            notification_id: newNotificationId,
          })
          .eq("id", eventId)
          .eq("user_id", currentUserId);

        if (updateError) {
          await Notifications.cancelScheduledNotificationAsync(
            newNotificationId,
          );
          throw updateError;
        }
      } catch (error) {
        console.error("GAGAL MEMPROSES AKSI PENGINGAT:", error);
      }
    };

    const subscription = Notifications.addNotificationResponseReceivedListener(
      handleNotificationResponse,
    );

    if (Platform.OS !== "web") {
      Notifications.getLastNotificationResponseAsync().then((response) => {
        if (response) {
          handleNotificationResponse(response);
        }
      });
    }

    if (!isLoading && user?.id && pendingNotificationResponse.current) {
      const pending = pendingNotificationResponse.current;
      pendingNotificationResponse.current = null;

      handleNotificationResponse(pending);
    }

    return () => subscription.remove();
  }, [router, user?.id, isLoading]);

  // Auth navigation / Route protection
  useEffect(() => {
    if (isLoading) return;

    const currentRoute = segments[0];

    if (!user && currentRoute !== "auth") {
      router.replace("/auth");
    } else if (user && currentRoute === "auth") {
      router.replace("/");
    }
  }, [user, isLoading, segments, router]);

  if (isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="push" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <WardrobeProvider>
        <RootNavigator />
      </WardrobeProvider>
    </AuthProvider>
  );
}
