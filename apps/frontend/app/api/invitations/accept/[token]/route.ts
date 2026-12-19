import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

/**
 * GET /api/invitations/accept/[token]
 * Read-only endpoint to check invitation status without modifying state.
 * Returns invitation details if the token is valid, pending, and not expired.
 * Does NOT modify accepted_at or any other state.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const { token } = await params;

    if (!token) {
      return Response.json({ error: "TOKEN_REQUIRED" }, { status: 400 });
    }

    // Look up invitation by token (read-only)
    const {
      data: invitation,
      error: fetchError,
    } = await supabase
      .from("workspace_invitations")
      .select("id, workspace_id, email, role, invited_by, expires_at, accepted_at")
      .eq("token", token)
      .single();

    if (fetchError || !invitation) {
      return Response.json({ error: "INVITATION_NOT_FOUND" }, { status: 404 });
    }

    // Validate not expired
    const isExpired =
      invitation.expires_at && new Date(invitation.expires_at) <= new Date();

    // Validate pending
    const isPending = invitation.accepted_at === null;

    // Verify authenticated user is the intended recipient
    const userEmail = user.email;
    const isRecipient =
      userEmail &&
      userEmail.toLowerCase() === invitation.email.toLowerCase();

    return Response.json({
      ok: true,
      invitation: {
        id: invitation.id,
        workspace_id: invitation.workspace_id,
        email: invitation.email,
        role: invitation.role,
        invited_by: invitation.invited_by,
        expires_at: invitation.expires_at,
        accepted_at: invitation.accepted_at,
        is_expired: isExpired,
        is_pending: isPending,
        is_recipient: isRecipient,
        can_accept: isPending && !isExpired && isRecipient,
      },
    });
  } catch {
    return Response.json({ error: "INVITATION_FETCH_FAILED" }, { status: 500 });
  }
}

/**
 * POST /api/invitations/accept/[token]
 * Mutation endpoint that accepts an invitation atomically via RPC.
 * Validates: token exists, not expired, pending, recipient matches authenticated user.
 * Prevents double acceptance and concurrent acceptance.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const { token } = await params;

    if (!token) {
      return Response.json({ error: "TOKEN_REQUIRED" }, { status: 400 });
    }

    // Call the transactional RPC function that handles all validation
    // and state changes atomically
    const {
      data: result,
      error: rpcError,
    } = await supabase.rpc("accept_invitation", { token });

    if (rpcError) {
      // Map RPC exceptions to appropriate HTTP status codes
      const message = String(rpcError.message || rpcError);
      if (message === "INVITATION_NOT_FOUND") {
        return Response.json({ error: "INVITATION_NOT_FOUND" }, { status: 404 });
      }
      if (message === "INVITATION_ALREADY_ACCEPTED") {
        return Response.json(
          { error: "INVITATION_ALREADY_ACCEPTED" },
          { status: 409 },
        );
      }
      if (message === "INVITATION_EXPIRED") {
        return Response.json({ error: "INVITATION_EXPIRED" }, { status: 410 });
      }
      if (message === "INVITATION_EMAIL_MISMATCH") {
        return Response.json(
          { error: "INVITATION_EMAIL_MISMATCH" },
          { status: 403 },
        );
      }
      if (message === "ALREADY_WORKSPACE_MEMBER") {
        return Response.json(
          { error: "ALREADY_WORKSPACE_MEMBER" },
          { status: 409 },
        );
      }
      if (message === "WORKSPACE_NOT_FOUND") {
        return Response.json({ error: "WORKSPACE_NOT_FOUND" }, { status: 404 });
      }
      return Response.json(
        { error: "INVITATION_ACCEPT_FAILED" },
        { status: 500 },
      );
    }

    const accepted = Array.isArray(result) ? result[0] : result;
    if (!accepted?.workspace_id || !accepted?.role) {
      return Response.json(
        { error: "INVITATION_ACCEPT_FAILED" },
        { status: 500 },
      );
    }
    return Response.json({
      ok: true,
      workspace_id: accepted.workspace_id,
      role: accepted.role,
    });
  } catch {
    return Response.json({ error: "INVITATION_ACCEPT_FAILED" }, { status: 500 });
  }
}
