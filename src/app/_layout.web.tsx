import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, View } from "react-native";
import { Slot, router, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { supabase } from "../lib/supabase";

type AuthStatus = "checking" | "signed-in" | "signed-out";

export default function WebRootLayout() {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const [introDone, setIntroDone] = useState(false);
  const segments = useSegments();
  const authEventVersion = useRef(0);
  const logoScale = useRef(new Animated.Value(0.72)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      authEventVersion.current += 1;
      setStatus(session ? "signed-in" : "signed-out");
    });
    const versionAtReadStart = authEventVersion.current;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (mounted && authEventVersion.current === versionAtReadStart) {
        setStatus(!error && data.session ? "signed-in" : "signed-out");
      }
    }).catch(() => {
      if (mounted && authEventVersion.current === versionAtReadStart) setStatus("signed-out");
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 500, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.sequence([
          Animated.spring(logoScale, { toValue: 1.08, friction: 5, tension: 65, useNativeDriver: true }),
          Animated.spring(logoScale, { toValue: 1, friction: 7, tension: 55, useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.timing(logoScale, { toValue: 1.055, duration: 420, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(logoScale, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    ]);
    animation.start();
    const timer = setTimeout(() => setIntroDone(true), 3600);
    return () => { animation.stop(); clearTimeout(timer); };
  }, [logoOpacity, logoScale]);

  useEffect(() => {
    if (status === "checking" || !introDone) return;
    const isAuthRoute = segments[0] === "auth" || segments[0] === "auth-callback";
    if (status === "signed-out" && !isAuthRoute) router.replace("/auth");
    else if (status === "signed-in" && isAuthRoute) router.replace("/");
  }, [status, introDone, segments]);

  // GitHub Pages is served from /Fluixx; Cloudflare Workers is served from /.
  const logoPath = typeof window !== "undefined" && window.location.pathname.startsWith("/Fluixx")
    ? "/Fluixx/assets/fluixx-logo.svg"
    : "/assets/fluixx-logo.svg";

  return (
    <View style={{ flex: 1, backgroundColor: "#080B14" }}>
      <StatusBar style="light" />
      <Slot />
      {(status === "checking" || !introDone) && (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#080B14", alignItems: "center", justifyContent: "center" }}>
          <Animated.Image
            source={{ uri: logoPath }}
            resizeMode="contain"
            style={{ width: 144, height: 144, opacity: logoOpacity, transform: [{ scale: logoScale }] }}
            accessibilityLabel="FLUIXX"
          />
        </View>
      )}
    </View>
  );
}
