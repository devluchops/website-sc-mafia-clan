import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { sendInviteEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";
import { sendPushToAll } from "@/lib/push";

// GET: Obtener todos los miembros
export async function GET() {
  try {
    const sql = getDb();
    const members = await sql`SELECT * FROM members ORDER BY created_at DESC`;
    return NextResponse.json(members);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST: Agregar/actualizar miembro
export async function POST(request) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const permissions = session.user?.permissions;
  if (!permissions?.is_admin && !permissions?.can_manage_members) {
    return NextResponse.json({ error: "No tienes permisos para gestionar miembros" }, { status: 403 });
  }

  try {
    const {
      id, name, race, rank, avatar, mmr, email, phone,
      main_race, races_played, level_rank,
      protoss_level, terran_level, zerg_level,
      social_facebook, social_discord, social_tiktok,
      social_kick, social_instagram, social_twitter, social_youtube,
      birth_date, join_date, notify
    } = await request.json();
    const sql = getDb();

    let memberId = id;
    let oldMember = null;

    if (id) {
      // Obtener valores antiguos antes de actualizar
      const oldMemberResult = await sql`SELECT * FROM members WHERE id = ${id}`;
      oldMember = oldMemberResult[0];

      // Actualizar
      await sql`
        UPDATE members
        SET name = ${name}, race = ${main_race || race || 'Terran'}, rank = ${rank},
            avatar = ${avatar}, mmr = ${mmr}, email = ${email || null}, phone = ${phone || null},
            main_race = ${main_race || race || 'Terran'},
            races_played = ${races_played || race || 'Terran'},
            level_rank = ${level_rank || 'B'},
            protoss_level = ${protoss_level || '-'},
            terran_level = ${terran_level || '-'},
            zerg_level = ${zerg_level || '-'},
            social_facebook = ${social_facebook || ''},
            social_discord = ${social_discord || ''},
            social_tiktok = ${social_tiktok || ''},
            social_kick = ${social_kick || ''},
            social_instagram = ${social_instagram || ''},
            social_twitter = ${social_twitter || ''},
            social_youtube = ${social_youtube || ''},
            birth_date = ${birth_date || null},
            join_date = ${join_date || null},
            updated_at = NOW()
        WHERE id = ${id}
      `;

      // Obtener valores nuevos después de actualizar
      const updatedMemberResult = await sql`SELECT * FROM members WHERE id = ${id}`;
      const updatedMember = updatedMemberResult[0];

      // Log audit
      await logAudit({
        action: "UPDATE",
        tableName: "members",
        recordId: id,
        session,
        request,
        oldValues: oldMember,
        newValues: updatedMember,
        permissionUsed: permissions?.is_admin ? "is_admin" : "can_manage_members",
      });
    } else {
      // Crear nuevo
      const result = await sql`
        INSERT INTO members (
          name, race, rank, avatar, mmr, email, phone,
          main_race, races_played, level_rank,
          protoss_level, terran_level, zerg_level,
          social_facebook, social_discord, social_tiktok,
          social_kick, social_instagram, social_twitter, social_youtube,
          birth_date, join_date
        )
        VALUES (
          ${name}, ${main_race || race || 'Terran'}, ${rank}, ${avatar}, ${mmr}, ${email || null}, ${phone || null},
          ${main_race || race || 'Terran'}, ${races_played || race || 'Terran'}, ${level_rank || 'B'},
          ${protoss_level || '-'}, ${terran_level || '-'}, ${zerg_level || '-'},
          ${social_facebook || ''}, ${social_discord || ''}, ${social_tiktok || ''},
          ${social_kick || ''}, ${social_instagram || ''}, ${social_twitter || ''}, ${social_youtube || ''},
          ${birth_date || null}, ${join_date || null}
        )
        RETURNING *
      `;
      memberId = result[0].id;
      const newMember = result[0];

      // Log audit
      await logAudit({
        action: "CREATE",
        tableName: "members",
        recordId: memberId,
        session,
        request,
        newValues: newMember,
        permissionUsed: permissions?.is_admin ? "is_admin" : "can_manage_members",
      });

      // Notificación de bienvenida al clan (opcional, solo si el admin lo marcó)
      if (notify === true) {
        try {
          await sendPushToAll(
            {
              title: `¡${name} se unió al clan! 🎉`,
              body: `Dale la bienvenida al nuevo integrante del Clan MAFIA.`,
              url: "/#roster",
              tag: `member-join-${memberId}`,
            },
            { kind: "alta-miembro", sentBy: session.user?.discordUsername || session.user?.name || "admin" }
          );
        } catch (e) {
          console.error("Push de alta de miembro falló:", e.message);
        }
      }
    }

    // Si tiene email y discord configurados, enviar invite automáticamente
    // solo si no ha iniciado sesión antes
    if (email && social_discord) {
      const member = await sql`
        SELECT * FROM members WHERE id = ${memberId} AND last_login_at IS NULL
      `;

      if (member.length > 0) {
        try {
          console.log(`Enviando invite automático a ${email}...`);

          // Generar token de verificación
          const { createVerificationToken } = await import('@/lib/verification');
          const verificationToken = await createVerificationToken(memberId);

          // Enviar email de invitación con token de verificación
          await sendInviteEmail(member[0], verificationToken);

          await sql`
            UPDATE members
            SET invite_sent_at = NOW()
            WHERE id = ${memberId}
          `;
          console.log(`✅ Invite con verificación enviado a ${email}`);
        } catch (emailError) {
          // No fallar la operación si el email falla
          console.error('Error enviando invite automático:', emailError);
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE: Eliminar miembro
export async function DELETE(request) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const permissions = session.user?.permissions;
  if (!permissions?.is_admin && !permissions?.can_manage_members) {
    return NextResponse.json({ error: "No tienes permisos para eliminar miembros" }, { status: 403 });
  }

  try {
    const { id, notify } = await request.json();
    const sql = getDb();

    // Obtener miembro completo antes de eliminar
    const [member] = await sql`SELECT * FROM members WHERE id = ${id}`;

    if (member && member.discord_id) {
      // Eliminar permisos asociados
      await sql`DELETE FROM user_permissions WHERE discord_id = ${member.discord_id}`;

      // Eliminar de usuarios autorizados
      await sql`DELETE FROM discord_authorized_users WHERE discord_id = ${member.discord_id}`;
    }

    // Eliminar miembro
    await sql`DELETE FROM members WHERE id = ${id}`;

    // Log audit
    await logAudit({
      action: "DELETE",
      tableName: "members",
      recordId: id,
      session,
      request,
      oldValues: member,
      permissionUsed: permissions?.is_admin ? "is_admin" : "can_manage_members",
    });

    // Notificación de baja del clan (opcional, solo si el admin lo marcó)
    if (notify === true && member?.name) {
      try {
        await sendPushToAll(
          {
            title: `${member.name} dejó el clan`,
            body: `${member.name} ya no forma parte del Clan MAFIA.`,
            url: "/#roster",
            tag: `member-leave-${id}`,
          },
          { kind: "baja-miembro", sentBy: session.user?.discordUsername || session.user?.name || "admin" }
        );
      } catch (e) {
        console.error("Push de baja de miembro falló:", e.message);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Miembro y sus permisos eliminados correctamente"
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
