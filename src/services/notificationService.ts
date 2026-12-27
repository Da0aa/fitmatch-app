import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "../lib/supabase";

export async function registerForPushNotificationsAsync(userId: string) {
  if (!Device.isDevice) {
    throw new Error("Push Notification membutuhkan perangkat fisik.");
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "FitMatch Notifications",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#6D9BC3",
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();

  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    throw new Error("Izin notifikasi tidak diberikan.");
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    throw new Error("Project ID EAS belum dikonfigurasi.");
  }

  const token = await Notifications.getExpoPushTokenAsync({
    projectId,
  });

  const { error } = await supabase.from("device_push_tokens").upsert(
    {
      user_id: userId,
      expo_push_token: token.data,
      device_name: Device.deviceName ?? Device.modelName ?? "Unknown Device",
      platform: Platform.OS,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: "expo_push_token",
    },
  );

  if (error) throw error;

  console.log("Push Token berhasil disimpan ke Supabase.");

  return token.data;
}
