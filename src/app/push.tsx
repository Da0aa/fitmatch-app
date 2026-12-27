import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export default function PushScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    const checkRegistration = async () => {
      if (!user?.id) {
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("device_push_tokens")
          .select("id")
          .eq("user_id", user.id)
          .limit(1);

        if (error) throw error;

        setRegistered((data?.length ?? 0) > 0);
      } catch (error) {
        console.error("Gagal memeriksa registrasi:", error);
      } finally {
        setLoading(false);
      }
    };

    void checkRegistration();
  }, [user?.id]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Push Notification</Text>

      <Text style={styles.subtitle}>
        FitMatch menggunakan notifikasi untuk memberikan informasi dan pengingat
        terkait aktivitasmu.
      </Text>

      <View style={styles.card}>
        {loading ? (
          <ActivityIndicator size="large" color="#1E3A8A" />
        ) : (
          <>
            <Text style={styles.icon}>{registered ? "🔔" : "🔕"}</Text>

            <Text style={styles.statusTitle}>
              {registered ? "Perangkat Terdaftar" : "Perangkat Belum Terdaftar"}
            </Text>

            <Text style={styles.description}>
              {registered
                ? "Perangkatmu sudah terhubung untuk menerima Push Notification FitMatch."
                : "Token perangkat belum tersimpan. Pastikan izin notifikasi sudah diberikan dan coba login kembali."}
            </Text>
          </>
        )}
      </View>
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
    lineHeight: 21,
  },
  card: {
    backgroundColor: "#EFF6FF",
    padding: 24,
    borderRadius: 16,
    alignItems: "center",
  },
  icon: {
    fontSize: 40,
    marginBottom: 12,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 10,
  },
  description: {
    fontSize: 13,
    color: "#475569",
    textAlign: "center",
    lineHeight: 21,
  },
});
