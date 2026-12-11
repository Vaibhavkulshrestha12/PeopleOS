import "./signin.css";

export const metadata = {
  title: "PeopleOS",
  description: "People, moving forward.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head><link rel="stylesheet" href="/styles.css" /></head>
      <body>{children}</body>
    </html>
  );
}
