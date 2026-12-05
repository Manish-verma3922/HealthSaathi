// "Share on WhatsApp" link with a ready message. Works on phones (opens the app) and computers (WhatsApp Web).
export const whatsappShareUrl = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

// Absolute link to a page of this site, for messages shared outside it.
export const siteLink = (path) => (typeof window === "undefined" ? path : `${window.location.origin}${path}`);
