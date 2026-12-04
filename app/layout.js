import "./globals.css";
import "./personal-space-refresh.css";
import PWARegister from "./components/PWARegister";

export const metadata = {
  title: "ONE SPACE — Your Personal Space",
  description: "Your private home for files, memories, tasks, connections and everyday life.",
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
