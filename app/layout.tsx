import "./globals.css";

export const metadata = {
  title: "Site scanner",
  description: "Check what your site is exposing.",
  other: { "scan-verify": "7822da52371a44fcbe2ad0f08c359c5b" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<script src="/test-key.js" async /></body>
    </html>
  );
}
