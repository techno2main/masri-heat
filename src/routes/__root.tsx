import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode } from "react";

import { ErrorScreen } from "@/components/mh/feedback/error-screen";
import { pageCode } from "@/lib/error-page";
import { ApiError } from "@/lib/api/client";
import appCss from "../styles.css?url";
import { StoreProvider } from "@/lib/store";
import { ConfirmationProvider } from "@/components/mh/feedback/confirmation-provider";
import { AppShell } from "@/components/mh/layout/app-shell";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return <ErrorScreen code={404} />;
}
function ErrorComponent({ error }: ErrorComponentProps) {
  return <ErrorScreen code={error instanceof ApiError ? pageCode(error.status) : 500} />;
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MASRI HEAT — The private universe of Ellene Masri" },
      {
        name: "description",
        content:
          "A private, invitation-only community around Ellene Masri: music, AI art, events and exclusive content.",
      },
      { name: "author", content: "MASRI HEAT" },
      { property: "og:title", content: "MASRI HEAT" },
      {
        property: "og:description",
        content: "A private, invitation-only community around Ellene Masri.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Inter:wght@400;500;600&display=swap",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    // Browser extensions (e.g. Grid Ruler) inject style attributes on <html> before React
    // hydrates. Suppress the attribute diff for this element only so the mismatch is not logged.
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <StoreProvider>
        <ConfirmationProvider>
          <AppShell>
            <Outlet />
          </AppShell>
          <Toaster position="top-center" />
        </ConfirmationProvider>
      </StoreProvider>
    </QueryClientProvider>
  );
}
