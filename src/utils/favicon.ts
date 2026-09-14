export const DEFAULT_FAVICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><defs><linearGradient id='g' x1='0%' y1='0%' x2='100%' y2='100%'><stop offset='0%' stop-color='%232563eb'/><stop offset='50%' stop-color='%234f46e5'/><stop offset='100%' stop-color='%237c3aed'/></linearGradient></defs><rect width='32' height='32' rx='8' fill='url(%23g)'/><path d='M16 6 L24 9.5 V15.5 C24 20.5 20.5 24.5 16 26 C11.5 24.5 8 20.5 8 15.5 V9.5 Z' fill='none' stroke='%23ffffff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/><path d='M12.5 16 L15 18.5 L20 13.5' fill='none' stroke='%23ffffff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></svg>";

/**
 * Dynamically updates the browser favicon and shortcut icons.
 * If a custom logo URL / base64 is provided from System Settings, it is used.
 * Otherwise, it falls back to the modern ServerGuard shield SVG.
 */
export function setAppFavicon(logoUrl?: string | null): void {
  try {
    const targetUrl = (logoUrl && typeof logoUrl === "string" && logoUrl.trim().length > 0)
      ? logoUrl.trim()
      : DEFAULT_FAVICON;

    // Cache to localStorage for instantaneous loading before React mount
    if (logoUrl && typeof logoUrl === "string" && logoUrl.trim().length > 0) {
      localStorage.setItem("app_favicon", logoUrl.trim());
    } else {
      localStorage.removeItem("app_favicon");
    }

    // Update or create standard icon link
    let link: HTMLLinkElement | null = document.querySelector("link[rel='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = targetUrl;

    // Update or create shortcut icon link
    let shortcutLink: HTMLLinkElement | null = document.querySelector("link[rel='shortcut icon']");
    if (!shortcutLink) {
      shortcutLink = document.createElement("link");
      shortcutLink.rel = "shortcut icon";
      document.head.appendChild(shortcutLink);
    }
    shortcutLink.href = targetUrl;

    // Update apple touch icon
    let appleLink: HTMLLinkElement | null = document.querySelector("link[rel='apple-touch-icon']");
    if (!appleLink) {
      appleLink = document.createElement("link");
      appleLink.rel = "apple-touch-icon";
      document.head.appendChild(appleLink);
    }
    appleLink.href = targetUrl;
  } catch (e) {
    console.warn("Failed to set app favicon:", e);
  }
}
