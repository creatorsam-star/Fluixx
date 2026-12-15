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
        <style>{`
          html, body, #root { min-height: 100%; background: #080B14; }
          #fluixx-startup-splash {
            position: fixed; inset: 0; z-index: 2147483647;
            display: flex; align-items: center; justify-content: center;
            background: #080B14; opacity: 1;
            animation: fluixx-splash-exit 500ms ease 3.1s forwards;
          }
          #fluixx-startup-logo {
            width: 144px; height: 144px; object-fit: contain;
            animation: fluixx-logo-intro 3.6s cubic-bezier(.2,.8,.2,1) both;
          }
          @keyframes fluixx-logo-intro {
            0% { opacity: 0; transform: scale(.72); }
            18% { opacity: 1; transform: scale(1.08); }
            30% { opacity: 1; transform: scale(1); }
            72% { opacity: 1; transform: scale(1); }
            86% { opacity: 1; transform: scale(1.055); }
            100% { opacity: 1; transform: scale(1); }
          }
          @keyframes fluixx-splash-exit { to { opacity: 0; visibility: hidden; pointer-events: none; } }
          @media (prefers-reduced-motion: reduce) {
            #fluixx-startup-logo { animation: none; opacity: 1; transform: none; }
            #fluixx-startup-splash { animation: none; }
          }
        `}</style>
        <ScrollViewStyleReset />
      </head>
      <body style={{ backgroundColor: "#080B14", margin: 0 }}>
        <div id="fluixx-startup-splash" aria-label="FLUIXX loading">
          <img id="fluixx-startup-logo" src="./fluixx-icon.svg" alt="FLUIXX" />
        </div>
        {children}
        <script src="./register-sw.js" defer />
      </body>
    </html>
  );
}
