import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Server MCP YouTube per ChatGPT e Claude",
  description:
    "Collega Resumari a ChatGPT, Claude, Cursor e altri client MCP: il tuo assistente AI recupera da solo la trascrizione dei video YouTube che gli indichi.",
  path: "/mcp",
});

export default function McpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
