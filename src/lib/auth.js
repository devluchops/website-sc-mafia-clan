import DiscordProvider from "next-auth/providers/discord";
import GoogleProvider from "next-auth/providers/google";
import { getDb } from "@/lib/db";
import { logSession } from "@/lib/audit";

const providers = [
  DiscordProvider({
    clientId: process.env.DISCORD_CLIENT_ID,
    clientSecret: process.env.DISCORD_CLIENT_SECRET,
    // Discord ahora envía el parámetro `iss` en el callback y openid-client
    // (next-auth v4) lo rechaza si el provider no declara su issuer.
    // Bug upstream: nextauthjs/next-auth#12694
    issuer: "https://discord.com",
  }),
];

// Google es opcional: solo se habilita si están configuradas las credenciales,
// así el build y el login con Discord siguen funcionando aunque no esté montado.
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

// Autoriza un login de Google por email: debe ser miembro del clan
// (members.email) o estar en discord_authorized_users.email.
async function isGoogleAllowed(sql, email) {
  if (!email) return false;
  const [authorized, members] = await Promise.all([
    sql`SELECT 1 FROM discord_authorized_users WHERE LOWER(email) = ${email} LIMIT 1`,
    sql`SELECT 1 FROM members WHERE LOWER(email) = ${email} LIMIT 1`,
  ]);
  return authorized.length > 0 || members.length > 0;
}

export const authOptions = {
  providers,
  callbacks: {
    async signIn({ user, account, profile }) {
      try {
        const sql = getDb();

        // --- Google ---
        if (account?.provider === "google") {
          const email = (user?.email || profile?.email || "").toLowerCase();
          const isAllowed = await isGoogleAllowed(sql, email);

          if (isAllowed) {
            await sql`
              UPDATE members
              SET last_login_at = NOW(), updated_at = NOW()
              WHERE LOWER(email) = ${email}
            `;
          }

          await logSession({
            action: isAllowed ? "LOGIN" : "LOGIN_FAILED",
            user: { username: user?.name, id: profile?.sub, email, provider: "google" },
            request: null,
          });

          return isAllowed;
        }

        // --- Discord (por defecto) ---
        console.log("=== Discord Login Info ===");
        console.log("Username:", profile.username);
        console.log("Discord ID:", profile.id);
        console.log("Email:", user.email);
        console.log("========================");

        // Verificar si está en discord_authorized_users
        const authorizedUsers = await sql`
          SELECT * FROM discord_authorized_users
          WHERE discord_id = ${profile.id}
             OR discord_username = ${profile.username}
             OR email = ${user.email}
        `;

        // Verificar si es un miembro del clan (tiene social_discord configurado)
        const members = await sql`
          SELECT * FROM members
          WHERE social_discord = ${profile.username}
        `;

        const isMember = members.length > 0;
        const isAuthorizedUser = authorizedUsers.length > 0;

        console.log("Is member?", isMember);
        console.log("Is authorized user?", isAuthorizedUser);

        // Si es miembro pero no está en authorized_users, agregarlo automáticamente
        if (isMember && !isAuthorizedUser) {
          console.log("Creating authorized user for member:", profile.username);
          await sql`
            INSERT INTO discord_authorized_users (discord_id, discord_username, email)
            VALUES (${profile.id}, ${profile.username}, ${user.email})
          `;
        }

        // Actualizar discord_id y last_login_at en members si hay match
        if (isMember) {
          await sql`
            UPDATE members
            SET discord_id = ${profile.id}, last_login_at = NOW(), updated_at = NOW()
            WHERE social_discord = ${profile.username}
          `;
        }

        // Actualizar discord_id en discord_authorized_users si existe
        await sql`
          UPDATE discord_authorized_users
          SET discord_id = ${profile.id}, updated_at = NOW()
          WHERE discord_username = ${profile.username} AND discord_id IS NULL
        `;

        // Permitir acceso si es miembro O usuario autorizado
        const isAllowed = isMember || isAuthorizedUser;
        console.log("Access allowed?", isAllowed);

        // Log audit de sesión
        if (isAllowed) {
          await logSession({ action: "LOGIN", user: profile, request: null });
        } else {
          await logSession({ action: "LOGIN_FAILED", user: profile, request: null });
        }

        return isAllowed;
      } catch (error) {
        console.error("Error checking authorization:", error);
        return false;
      }
    },

    async jwt({ token, user, account, profile }) {
      // Recordar con qué proveedor entró (persiste tras el primer login)
      if (account?.provider) token.provider = account.provider;

      // --- Google: resolver discord_id por email para que los permisos funcionen ---
      if (account?.provider === "google") {
        const email = (user?.email || profile?.email || "").toLowerCase();
        token.email = user?.email || profile?.email || token.email;
        try {
          const sql = getDb();
          const [member] = await sql`
            SELECT discord_id, email_verified FROM members
            WHERE LOWER(email) = ${email} LIMIT 1
          `;
          if (member?.discord_id) token.discordId = member.discord_id;
          token.emailVerified = member?.email_verified || false;

          if (!token.discordId) {
            const [au] = await sql`
              SELECT discord_id, discord_username FROM discord_authorized_users
              WHERE LOWER(email) = ${email} LIMIT 1
            `;
            if (au?.discord_id) {
              token.discordId = au.discord_id;
              token.discordUsername = au.discord_username;
            }
          }
        } catch (error) {
          console.error("Error en jwt (Google):", error);
        }
        return token;
      }

      // --- Discord (por defecto) ---
      if (profile) {
        token.discordId = profile.id;
        token.discordUsername = profile.username;

        // Obtener email_verified status
        try {
          const sql = getDb();
          const [member] = await sql`
            SELECT email_verified FROM members
            WHERE discord_id = ${profile.id}
          `;
          token.emailVerified = member?.email_verified || false;
        } catch (error) {
          console.error("Error loading email_verified in JWT:", error);
          token.emailVerified = false;
        }
      }

      // Si no hay discordId pero hay account, obtenerlo del user
      if (!token.discordId && user?.name) {
        token.discordUsername = user.name;
      }

      return token;
    },

    async session({ session, token }) {
      // Agregar info a la sesión
      if (token) {
        session.user.provider = token.provider || "discord";

        let discordId = token.discordId;
        let discordUsername = token.discordUsername;

        // Fallback: si no hay discordId en el token, buscarlo en la BD por
        // username o email (sirve para Discord y para Google).
        if (!discordId) {
          try {
            const sql = getDb();
            const users = await sql`
              SELECT discord_id, discord_username
              FROM discord_authorized_users
              WHERE discord_username = ${session.user.name}
                 OR email = ${session.user.email}
              LIMIT 1
            `;
            if (users.length > 0) {
              discordId = users[0].discord_id;
              discordUsername = users[0].discord_username;
            }
          } catch (error) {
            console.error("Error fetching discord_id:", error);
          }
        }

        // Sincronizar discord_id en la tabla members si hay un match por social_discord
        if (discordId && discordUsername) {
          try {
            const sql = getDb();
            await sql`
              UPDATE members
              SET discord_id = ${discordId}
              WHERE social_discord = ${discordUsername}
                AND (discord_id IS NULL OR discord_id != ${discordId})
            `;
          } catch (error) {
            console.error("Error syncing discord_id to members:", error);
          }
        }

        session.user.discordId = discordId;
        session.user.discordUsername = discordUsername;

        // Obtener permisos del usuario
        try {
          const sql = getDb();
          const permissions = await sql`
            SELECT * FROM user_permissions WHERE discord_id = ${discordId}
          `;
          session.user.permissions = permissions[0] || {
            is_admin: false,
            can_publish_blog: false,
            can_publish_videos: false,
            can_publish_events: false,
            can_edit_rules: false,
            can_manage_members: false,
            can_manage_permissions: false,
          };
        } catch (error) {
          console.error("Error loading permissions:", error);
          session.user.permissions = { is_admin: false };
        }

        // Estado de email verification (sin borrar el email de Google si no hay miembro)
        try {
          const sql = getDb();
          const [member] = await sql`
            SELECT email, email_verified FROM members
            WHERE discord_id = ${discordId}
          `;
          if (member) {
            session.user.email = member.email || session.user.email || token.email || null;
            session.user.emailVerified = member.email_verified || false;
          } else {
            session.user.email = session.user.email || token.email || null;
            session.user.emailVerified = token.emailVerified || false;
          }
        } catch (error) {
          console.error("Error loading email verification status:", error);
          session.user.emailVerified = false;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
};
