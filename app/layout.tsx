import "./globals.css";

export const metadata = {
  title: "Site scanner",
  description: "Check what your site is exposing.",
  other: { "scan-verify": "c169b2f9e06b13ee5e5ee044c99b6b65" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
