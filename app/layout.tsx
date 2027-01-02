import "./globals.css";

export const metadata = {
  title: "Site scanner",
  description: "Check what your site is exposing.",
  other: { "scan-verify": "4bfb14be100a90ee4a4d4c3fe9271c70" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}