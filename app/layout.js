import "./globals.css";

export const metadata = {
  title: "ONE SPACE — Your world, in one place",
  description: "A private space for your files, memories and everyday work."
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}