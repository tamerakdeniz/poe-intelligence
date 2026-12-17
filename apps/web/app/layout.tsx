import "@fontsource/marcellus";
import "@fontsource-variable/instrument-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "./style.css";
export const metadata = {
  title: "The Ashen Archive • PoE Intelligence",
  description: "Path of Building 2 karakter geçmişi",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
