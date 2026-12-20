import "./style.css";
export const metadata = { title: "Snowball Studio · Curriculum review" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
