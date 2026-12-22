import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { Tabs, useRouter, useSegments } from "expo-router";
import { useEffect, useRef } from "react";

import { Platform } from "react-native";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { WardrobeProvider } from "../context/WardrobeContext";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function TabNavigator() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const lastNotificationResponse = useRef<string | null>(null);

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

    return () => {
      subscription.remove();
    };
  }, []);

  // Menangani ketika notifikasi diklik
  useEffect(() => {
    const handleNotificationResponse = (
      response: Notifications.NotificationResponse,
    ) => {
      const notificationId = response.notification.request.identifier;

      if (lastNotificationResponse.current === notificationId) return;

      lastNotificationResponse.current = notificationId;

      const data = response.notification.request.content.data;

      if (data?.screen === "notifications") {
        router.push("/notifications");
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

    return () => {
      subscription.remove();
    };
  }, [router]);

  // Auth navigation
  useEffect(() => {
    if (isLoading) return;

    const currentRoute = segments[0];

    if (!user && currentRoute !== "auth" && currentRoute !== "notifications") {
      router.replace("/auth");
    } else if (user && currentRoute === "auth") {
      router.replace("/");
    }
  }, [user, isLoading, segments, router]);

  if (isLoading) {
    return null;
  }

  // Bagian return Tabs kamu tetap seperti sebelumnya

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#6D9BC3",
        tabBarInactiveTintColor: "#9CA3AF",
        tabBarStyle: {
          height: 68,
          paddingBottom: 8,
          paddingTop: 6,
          backgroundColor: "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#E5E7EB",
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "500",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={String(color)} />
          ),
        }}
      />

      <Tabs.Screen
        name="wardrobe"
        options={{
          title: "Wardrobe",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="shirt-outline" size={size} color={String(color)} />
          ),
        }}
      />

      <Tabs.Screen
        name="match"
        options={{
          title: "Match",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="sparkles-outline"
              size={size}
              color={String(color)}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="explore"
        options={{
          title: "Explore",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="search-outline" size={size} color={String(color)} />
          ),
        }}
      />

      <Tabs.Screen
        name="auth"
        options={{
          tabBarItemStyle: {
            display: "none",
          },
          headerShown: false,
        }}
      />

      <Tabs.Screen
        name="notifications"
        options={{
          title: "Notifications",
          tabBarButton: () => null,
        }}
      />

      <Tabs.Screen
        name="push"
        options={{
          title: "Push Token",
          tabBarButton: () => null,
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  return (
    <AuthProvider>
      <WardrobeProvider>
        <TabNavigator />
      </WardrobeProvider>
    </AuthProvider>
  );
}
