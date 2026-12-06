import { Slot } from "expo-router";

/**
 * Browser root: render the active route directly.
 * Stack/Tabs can pull native navigation primitives into the web runtime;
 * Slot avoids mounting a native navigator on React Native Web.
 */
export default function WebRootLayout() {
  return <Slot />;
}
