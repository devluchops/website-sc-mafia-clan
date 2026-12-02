// Invitación de acceso a la web del clan, para copiarla o mandarla por WhatsApp desde el admin.
// Sin dependencias de servidor: la usa src/app/admin/page.js en el navegador.

export function buildInviteMessage(name, url) {
  return `Hola ${name || ""}, te damos acceso a la web del Clan MAFIA.\n\nEntra, vincula tu cuenta (Google o Discord) y completa tu perfil (cumpleaños, raza y WhatsApp). ¡Bienvenido al clan!\n\nTu link de acceso:\n${url}`;
}

// wa.me con el mensaje escrito. Con teléfono abre el chat del miembro; sin teléfono
// (o solo el código de país, como "+51") WhatsApp deja elegir el contacto.
export function whatsappInviteUrl(phone, message) {
  const digits = String(phone || "").replace(/\D/g, "");
  const text = encodeURIComponent(message);
  return digits.length >= 8 ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}
