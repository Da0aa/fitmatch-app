import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

import { registerForPushNotificationsAsync } from "../services/notificationService";

export default function PushScreen() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    try {
      setLoading(true);
      setStatus("");

      const pushToken = await registerForPushNotificationsAsync();

      setToken(pushToken);
      setStatus("Push Token berhasil didaftarkan!");
    } catch (error) {
      console.error(error);

      setStatus(
        error instanceof Error
          ? error.message
          : "Gagal mendapatkan Push Token.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Push Notification</Text>

      <Text style={styles.subtitle}>
        Daftarkan perangkatmu untuk menerima notifikasi dari FitMatch.
      </Text>

      <Pressable
        style={styles.button}
        onPress={handleRegister}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Daftarkan Push Token</Text>
        )}
      </Pressable>

      {status !== "" && <Text style={styles.status}>{status}</Text>}

      {token !== "" && (
        <View style={styles.tokenContainer}>
          <Text style={styles.tokenTitle}>Expo Push Token</Text>
          <Text selectable style={styles.token}>
            {token}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    padding: 24,
    justifyContent: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 30,
  },
  button: {
    backgroundColor: "#1E3A8A",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  status: {
    marginTop: 20,
    color: "#1E3A8A",
    textAlign: "center",
  },
  tokenContainer: {
    marginTop: 25,
    padding: 15,
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
  },
  tokenTitle: {
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 10,
  },
  token: {
    color: "#334155",
    fontSize: 12,
    lineHeight: 20,
  },
});
