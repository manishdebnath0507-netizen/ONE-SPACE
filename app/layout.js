import "./globals.css";
import "./professional-ui.css";
import PWARegister from "./components/PWARegister";

export const metadata = {
  title: "ONE SPACE — Your world, in one place",
  description: "A private space for your files, memories and everyday work.",
  manifest: "/manifest.webmanifest"
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#18213b"
};

export default function RootLayout({ children }) {
  return <html lang="en"><body><PWARegister />{children}</body></html>;
}
