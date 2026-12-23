import type { SupabaseClient } from '@supabase/supabase-js'

export async function inviteClubMember(
  supabase: SupabaseClient,
  {
    clubId,
    actorId,
    inviteeId,
  }: {
    clubId: string
    actorId: string
    inviteeId: string
  },
): Promise<{ error: Error | null }> {
  const { data: existing, error: existingError } = await supabase
    .from('club_members')
    .select('user_id')
    .eq('club_id', clubId)
    .eq('user_id', inviteeId)
    .maybeSingle()

  if (existingError) {
    return {
      error: new Error(existingError.message),
    }
  }

  if (existing) {
    return {
      error: new Error(
        'This person is already a member or has already been invited.',
      ),
    }
  }

  const { error: memberError } = await supabase
    .from('club_members')
    .insert({
      club_id: clubId,
      user_id: inviteeId,
      role: 'member',
      status: 'pending',
      invited_by: actorId,
    })

  if (memberError) {
    return {
      error: new Error(memberError.message),
    }
  }

  const { error: notificationError } = await supabase
    .from('notifications')
    .insert({
      user_id: inviteeId,
      actor_id: actorId,
      type: 'club_invite',
      club_id: clubId,
      recipe_id: null,
    })

  if (notificationError) {
    console.error(
      'Failed to create club invite notification:',
      notificationError,
    )

    // Roll the pending invitation back so we don't end up with
    // an invite the person was never notified about.
    await supabase
      .from('club_members')
      .delete()
      .eq('club_id', clubId)
      .eq('user_id', inviteeId)
      .eq('status', 'pending')

    return {
      error: new Error(notificationError.message),
    }
  }

  return {
    error: null,
  }
}

export async function respondToClubInvite(
  supabase: SupabaseClient,
  {
    clubId,
    inviteeId,
    accept,
    notificationId,
  }: {
    clubId: string
    inviteeId: string
    accept: boolean
    notificationId: string
  },
): Promise<{ error: Error | null }> {
  if (accept) {
    const { error } = await supabase
      .from('club_members')
      .update({
        status: 'accepted',
      })
      .eq('club_id', clubId)
      .eq('user_id', inviteeId)
      .eq('status', 'pending')

    if (error) {
      return {
        error: new Error(error.message),
      }
    }
  } else {
    const { error } = await supabase
      .from('club_members')
      .delete()
      .eq('club_id', clubId)
      .eq('user_id', inviteeId)
      .eq('status', 'pending')

    if (error) {
      return {
        error: new Error(error.message),
      }
    }
  }

  const { error: notificationError } = await supabase
    .from('notifications')
    .update({
      read: true,
    })
    .eq('id', notificationId)
    .eq('user_id', inviteeId)

  if (notificationError) {
    return {
      error: new Error(notificationError.message),
    }
  }

  return {
    error: null,
  }
}
