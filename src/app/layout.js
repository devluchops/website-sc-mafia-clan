import "./globals.css";
import SessionProvider from "@/components/SessionProvider";
import PwaRegister from "@/components/PwaRegister";
import InstallBanner from "@/components/InstallBanner";
import NotifyBell from "@/components/NotifyBell";
import RulesGate from "@/components/RulesGate";
import ProfileGate from "@/components/ProfileGate";
import { IOS_SPLASH_SCREENS, splashMedia, splashSize } from "@/lib/pwa";

// El sitio es dinámico (auth + base de datos); evitamos el prerender estático
// que rompía el build (useContext null en /, /admin, /login, /404, etc.).
export const dynamic = "force-dynamic";

export const metadata = {
  metadataBase: new URL("https://clanmafia.devluchops.space"),
  title: "Clan MAFIA — StarCraft",
  description: "El mejor clan del StarCraft en mapa Fastest. Sitio oficial del Clan MAFIA.",
  manifest: "/manifest.json",
  applicationName: "Clan MAFIA",
  openGraph: {
    title: "Clan MAFIA — StarCraft Fastest",
    description: "El mejor clan de StarCraft en mapa Fastest. Showmatches, eventos y la familia MAFIA.",
    url: "https://clanmafia.devluchops.space",
    siteName: "Clan MAFIA",
    images: [{ url: "/logo.png", width: 885, height: 852, alt: "Clan MAFIA" }],
    locale: "es_PE",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Clan MAFIA — StarCraft Fastest",
    description: "El mejor clan de StarCraft en mapa Fastest.",
    images: ["/logo.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Clan MAFIA",
    // La pantalla de arranque del iPhone (así no queda negro al abrir la app instalada):
    // una imagen por modelo, ver IOS_SPLASH_SCREENS.
    startupImage: IOS_SPLASH_SCREENS.map((s) => ({
      url: `/pwa/splash/${splashSize(s)}`,
      media: splashMedia(s),
    })),
  },
  // iOS solo usa la pantalla de arranque con el meta viejo. Next emite el nombre nuevo
  // (mobile-web-app-capable), así que el viejo se agrega a mano.
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/logo.png", sizes: "any" },
    ],
    shortcut: "/favicon.svg",
    apple: "/logo.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#090a0f",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        {/* Captura el evento de instalación apenas lo dispara el navegador,
            antes de que monte el banner (si no, se pierde y el banner "no sale"). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__bip=e;});",
          }}
        />
        <SessionProvider>
          {children}
          <RulesGate />
          <ProfileGate />
        </SessionProvider>
        <PwaRegister />
        <InstallBanner />
        <NotifyBell />
      </body>
    </html>
  );
}
