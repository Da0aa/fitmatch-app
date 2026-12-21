import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

export default function NotificationsScreen() {
  const router = useRouter();

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#FFFFFF",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Text style={{ fontSize: 24, color: "#1E3A8A" }}>Style Reminder</Text>

      <Text style={{ marginTop: 10 }}>Halaman notifikasi berhasil dibuka.</Text>

      <Pressable
        onPress={() => router.back()}
        style={{
          marginTop: 20,
          padding: 15,
          backgroundColor: "#1E3A8A",
          borderRadius: 10,
        }}
      >
        <Text style={{ color: "#FFFFFF" }}>Kembali</Text>
      </Pressable>
    </View>
  );
}
