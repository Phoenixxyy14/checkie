import "./globals.css";

export const metadata = {
  title: "Site scanner",
  description: "Check what your site is exposing.",
  other: { "scan-verify": "477ac213e98f4b2b8ec9e94264461e4e" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
