import { MessageCircle } from "lucide-react";
import { whatsappShareUrl } from "../../utils/whatsapp";

// Opens WhatsApp with a ready message (a public page such as a doctor's profile or a blood request).
const WhatsAppShareLink = ({ text, label = "Share on WhatsApp", className = "" }) => (
  <a
    href={whatsappShareUrl(text)}
    target="_blank"
    rel="noreferrer"
    className={`inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2 text-sm font-bold text-white hover:brightness-95 ${className}`}
  >
    <MessageCircle size={16} /> {label}
  </a>
);

export default WhatsAppShareLink;
