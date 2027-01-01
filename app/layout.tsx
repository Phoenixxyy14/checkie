import "./globals.css";

export const metadata = {
  title: "Site scanner",
  description: "Check what your site is exposing.",
  other: { "scan-verify": "5ccf32fdbaab4abcab9cf96d46fca9bc" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<script src="/test-key.js" async /></body>
    </html>
  );
}
