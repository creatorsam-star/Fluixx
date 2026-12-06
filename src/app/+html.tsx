import { ScrollViewStyleReset } from "expo-router/html";
import type { ReactNode } from "react";

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#080B14" />
        <meta name="description" content="FLUIXX — Connect. Create. Share. Experience." />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="FLUIXX" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href="./manifest.json" />
        <link rel="icon" type="image/svg+xml" href="./fluixx-icon.svg" />
        <link rel="apple-touch-icon" href="./fluixx-icon.svg" />
        <ScrollViewStyleReset />
      </head>
      <body style={{ backgroundColor: "#080B14" }}>
        {children}
        <script src="./register-sw.js" defer />
      </body>
    </html>
  );
}
