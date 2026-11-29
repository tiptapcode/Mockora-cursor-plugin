# Sharing and invitations (Mockora server)

Sharing needs a Mockora **server with sign-in enabled**. Mockora desktop is single-user: every
sharing call answers 409 `sharing_requires_server_mode`. The sharing API accepts only a signed-in
Studio session, so agents explain the steps; they cannot share on the user's behalf.

## What can be shared

| Resource | Roles |
|----------|-------|
| Workspace | `viewer`, `editor` |
| Environment | `viewer`, `editor` |
| Folder | `viewer`, `editor` |

A membership can raise a person's role on that resource up to `editor`, never above it, and never
above a role an admin set explicitly.

## Studio steps

- **Copy link:** right-click a folder (or environment) → Copy link. The link opens the resource
  for people who already have access; it grants nothing by itself.
- **Invite:** right-click → Share → enter up to 20 email addresses, pick `viewer` or `editor` →
  Send. Only editors and admins can invite, and nobody can grant a role above their own.
  Inviting without binding the email to the invitee is admin-only.
- **Manage:** the Share dialog lists members and pending invitations: change a member's role,
  remove a member, resend or revoke an invitation.
- **Accept:** the invitee opens the email link, signs in (with the invited address when the
  invitation is email-bound) and becomes a member. Used, revoked or expired invitations answer
  409 (`invitation_used`, `invitation_closed`).

## Email delivery

Configured by the server admin (Settings, and the server's environment variables): Resend, AWS
SES, a log-only provider for development, or off. When no email goes out (log-only, off, or the
send failed), the inviter sees the accept link once and can pass it on securely. Inviting is
rate-limited per person (429 `rate_limited` with `retryAfter`).

## API tokens

Personal API tokens live in Studio → Settings → API tokens (server mode). See the mockora-setup
skill for scopes.
