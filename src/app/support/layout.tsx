import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Supporto e feedback",
  description:
    "Hai un problema o un'idea per Resumari? Scrivici dal modulo o via email: leggiamo ogni messaggio su trascrizioni, crediti, abbonamenti e API.",
  path: "/support",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
