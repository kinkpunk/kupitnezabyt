# API

This document tracks the implemented API surface. The current implementation
covers the core product flow with development auth, Google sign-in, Apple
sign-in, email magic link auth, and optional Telegram-compatible auth. The
release target is browser auth through Google sign-in (OAuth), email magic
links and Apple sign-in; Telegram auth remains optional integration and is not
part of the MVP release.

## Auth

```http
POST /api/auth/dev
```

Development-only endpoint. It is available only when `NODE_ENV=development` and
`DEV_AUTH_ENABLED=true`.

```json
{
  "telegramUserId": "local",
  "firstName": "Dev"
}
```

```http
POST /api/auth/telegram
```

Optional Telegram integration auth boundary for Telegram Mini App `initData`.
Not part of the MVP release. The backend validates the Telegram
signature and returns the same bearer token shape as dev auth.

```json
{
  "initData": "..."
}
```

Browser auth endpoints:

```http
POST /api/auth/email/request
POST /api/auth/email/verify
POST /api/auth/google/start
GET /api/auth/google/callback
POST /api/auth/apple/start
POST /api/auth/apple/callback
```

Auth start/request endpoints are rate-limited. Excess requests return `429`
with a generic `RATE_LIMITED` error.

Request body:

```json
{
  "email": "user@example.com"
}
```

The request endpoint returns a generic success response whether or not an
account already exists, creates a short-lived one-time magic link token, stores
only a hash, and sends the raw link through the configured email provider.

Verify body:

```json
{
  "token": "..."
}
```

`POST /api/auth/email/verify` consumes a valid token exactly once, creates or
updates the user for that email, and returns the same bearer token/session shape
as other auth exchanges.

`GET /api/auth/providers` reports which OAuth providers are configured on the
API, so the webapp can hide sign-in buttons that would fail:

```json
{
  "google": true,
  "apple": false
}
```

`POST /api/auth/google/start` returns:

```json
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?..."
}
```

The webapp redirects the browser to `authUrl`. Google then redirects back to
`GET /api/auth/google/callback`. The callback validates OAuth state, exchanges
the authorization code, verifies the Google ID token, resolves or creates the
user, and redirects to the webapp with a short callback result. The webapp stores
the returned bearer token in the same client-side session slot used by magic
links.

Production note: Google sign-in is the primary working auth method for the
deployed MVP — real users sign in through it. If the Google Auth Platform
publishing status is still `Testing`, only Google accounts added as test users
can complete the OAuth flow until the app is published or verified.

`POST /api/auth/apple/start` returns:

```json
{
  "authUrl": "https://appleid.apple.com/auth/authorize?..."
}
```

The webapp redirects the browser to `authUrl`. Apple posts back to
`POST /api/auth/apple/callback` with `response_mode=form_post`. The callback
validates OAuth state, exchanges the authorization code with a server-generated
Apple client secret JWT, verifies the Apple ID token issuer, audience, nonce and
expiry, resolves or creates the user, and redirects to the webapp with the same
callback result shape used by Google. Apple may return private relay emails,
and display name is not stored from the ID token because Apple usually provides
name only during the first authorization response.

Auth exchange endpoints return:

```json
{
  "token": "...",
  "user": {},
  "consentRecorded": true
}
```

`consentRecorded` reports whether the user has accepted the current versions
of both the Terms of Service and Privacy Policy: when the stored document
versions differ from `TERMS_VERSION` / `PRIVACY_VERSION`, the flag is `false`
and the webapp shows the re-acceptance screen. Public auth endpoints
(`telegram`, `email/verify`, and the OAuth `start` endpoints) accept an
optional `consent` object in the request body. It records the acceptance on
user creation and refreshes it when the submitted document versions differ
from the stored ones:

```json
{
  "consent": {
    "termsVersion": "1.0.0",
    "privacyVersion": "1.0.0",
    "acceptedAt": "2026-09-23T10:00:00.000Z"
  }
}
```

For OAuth flows the webapp submits `consent` to the `start` endpoint; the
API persists it on the OAuth state token and applies it to the user in the
callback. Version constants live in `@kupitnezabyt/shared` (`TERMS_VERSION`,
`PRIVACY_VERSION`, `LEGAL_DOCUMENTS_UPDATED_AT`).

All endpoints below require:

```http
Authorization: Bearer <token>
```

Product endpoints operate in the authenticated user's personal workspace by
default and also accept:

```http
X-Workspace-Id: <workspace-id>
```

When this header is present, the backend verifies that the authenticated user is
a joined workspace member. `OWNER` and `EDITOR` can write; `VIEWER` can read but
cannot write. This contract applies to category, item, shopping-list, in-app
reminder, check-session, and recommendation endpoints.

Account-level privacy operations remain user-wide: `GET /api/export/json`
exports the authenticated user's data, and `DELETE /api/me` deletes the
authenticated user's account.

## Workspaces

```http
GET /api/workspaces
```

Returns workspaces available to the authenticated user and ensures the personal
workspace exists for older accounts. The webapp uses this list to keep the
workspace switcher hidden while the user has only one personal workspace.

Successful response:

```json
[
  {
    "id": "workspace_user-1",
    "name": "Личный список",
    "ownerId": "user-1",
    "role": "OWNER",
    "joinedAt": "2026-06-25T09:00:00.000Z",
    "memberCount": 1,
    "owner": {
      "id": "user-1",
      "email": "owner@example.com",
      "displayName": "Alice",
      "firstName": null
    }
  }
]
```

## Workspace Invitations

```http
GET  /api/workspaces/:workspaceId/invitations
POST /api/workspaces/:workspaceId/invitations
POST /api/workspace-invitations/accept
POST /api/workspace-invitations/:invitationId/revoke
DELETE /api/workspaces/:workspaceId/members/:memberId
POST /api/workspaces/:workspaceId/transfer-ownership
```

Workspace invitation endpoints are part of the post-MVP collaboration
foundation. Creating an invitation requires the authenticated user to own the
workspace. The invited email must belong to an existing verified email user.
Invitation tokens are stored only as hashes, expire after seven days, and can be
accepted once.

Create invitation body:

```json
{
  "email": "member@example.com"
}
```

Successful response:

```json
{
  "sent": true,
  "invitation": {
    "id": "...",
    "workspaceId": "...",
    "email": "member@example.com",
    "role": "EDITOR",
    "expiresAt": "2026-07-02T12:00:00.000Z"
  }
}
```

Development responses may also include `devInvitationLink` when no email
provider API key is configured. Invitation email links point at the webapp with
`workspace_invite_token=...`; the webapp accepts the invitation after the user
is authenticated.

Accept invitation body:

```json
{
  "token": "..."
}
```

The signed-in user must have a verified email matching the invited email.
Successful acceptance returns the created or updated workspace membership.

`GET /api/workspaces/:workspaceId/invitations` is owner-only and returns the
workspace, pending invitations, and current members for the future settings UI.
`POST /api/workspace-invitations/:invitationId/revoke` is owner-only, marks a
pending invitation as revoked, and rejects already accepted invitations.
`DELETE /api/workspaces/:workspaceId/members/:memberId` is owner-only and
removes a non-owner member. Owners cannot remove themselves through this route.
`POST /api/workspaces/:workspaceId/transfer-ownership` is owner-only and accepts
`{ "memberId": "..." }`; the target member becomes `OWNER`, and the previous
owner remains in the workspace as `EDITOR`.

## Me

```http
GET    /api/me
POST   /api/me/consent
DELETE /api/me
```

`POST /api/me/consent` records an explicit acceptance of the Terms of Service
and Privacy Policy for the authenticated user. The body is the same `consent`
object accepted by the auth endpoints (document versions plus `acceptedAt`);
the stored `acceptedAt`/version pair overwrites the previous values, which is
how an updated document revision gets re-accepted. The endpoint is
rate-limited per authenticated user and returns `{ "recorded": true }`.
`GET /api/me` includes the stored consent columns
(`termsAcceptedAt`, `termsAcceptedVersion`, `privacyAcceptedAt`,
`privacyAcceptedVersion`).

`DELETE /api/me` deletes the authenticated user. Related user data is removed
through database cascades and becomes inaccessible through the API. If the user
owns a workspace with other members, deletion returns
`OWNED_SHARED_WORKSPACE_REQUIRES_TRANSFER`; the user must transfer ownership or
remove members first. Account deletion is rate-limited per authenticated user.

## Categories

```http
GET /api/categories
GET /api/categories?archived=true
POST /api/categories
POST /api/categories/reorder
GET /api/categories/:id
PATCH /api/categories/:id
POST /api/categories/:id/archive
POST /api/categories/:id/restore
DELETE /api/categories/:id
```

Reorder body:

```json
{
  "categoryIds": ["category-2", "category-1"]
}
```

`POST /api/categories/reorder` updates `sortOrder` for active categories owned
by the authenticated user and returns the active category list in persisted
order. The payload must include every active category exactly once. Unknown,
archived, duplicate, incomplete, or cross-user ids are rejected.

Create body:

```json
{
  "name": "Аптека",
  "icon": "💊",
  "usageCycleDays": 14,
  "reminderEnabled": true
}
```

`usageCycleDays` and `reminderEnabled` are optional. When `usageCycleDays` is set,
`nextCheckAt` is scheduled automatically; `reminderEnabled` defaults to `true`.

## Items

```http
GET /api/items
GET /api/items?archived=true
GET /api/items?sort=status
GET /api/items?archived=true&sort=status
GET /api/items/search?q=...
POST /api/items
POST /api/items/reorder
GET /api/items/:id
PATCH /api/items/:id
POST /api/items/:id/status
POST /api/items/:id/snooze
POST /api/items/:id/archive
POST /api/items/:id/restore
DELETE /api/items/:id
```

Create body:

```json
{
  "categoryId": "...",
  "name": "Ибупрофен",
  "brand": "optional",
  "notes": "optional",
  "importance": "NORMAL",
  "usageCycleDays": 30,
  "reminderEnabled": true
}
```

When `usageCycleDays` is set, the item is created with status `IN_STOCK`;
without it the initial status is `NEED_BUY` and the item appears in the
shopping list. `reminderEnabled` is optional and defaults to `true`.

Supported importance values (optional, defaults to `NORMAL`; invalid values
return `400 INVALID_IMPORTANCE`):

```text
LOW
NORMAL
HIGH
CRITICAL
```

Importance is a stored attribute only: it does not change status transitions,
shopping list ordering, or reminder scheduling.

Status body:

```json
{
  "status": "NEED_BUY"
}
```

Supported statuses:

```text
IN_STOCK
LOW
NEED_BUY
PAUSED
```

Changing status is transactional: the item is updated and the linked shopping
list entry is created, updated, or completed according to product rules.

Search matches active, non-archived items by item `name`, `brand`, `notes`, and
category name. Results are scoped to the authenticated user and limited to 50
items.

Reorder body:

```json
{
  "categoryId": "...",
  "itemIds": ["item-2", "item-1"]
}
```

`POST /api/items/reorder` updates the `sortOrder` of every active item in the
category. The payload must include every active item id exactly once. Unknown,
archived, duplicate, incomplete, or cross-workspace ids are rejected. `VIEWER`
members receive `403 WORKSPACE_WRITE_FORBIDDEN`.

`GET /api/items` accepts an optional `sort` query parameter. The default value
`manual` returns items ordered by `sortOrder` and then `createdAt`. When
`sort=status`, items are ordered by product status urgency
(`NEED_BUY`, `LOW`, `IN_STOCK`, `PAUSED`), then by `sortOrder`, then by
`createdAt`. The webapp uses this for the category view toggle while keeping
manual reorder as the default.

Snooze body:

```json
{
  "days": 3
}
```

Snoozing sets `Item.nextCheckAt` to `now + days` and recreates the pending
`ITEM_CHECK` reminder data. In the MVP this powers in-app reminders;
optional external Telegram delivery is handled by `apps/worker` only when that
integration is deployed.

Update body:

```json
{
  "name": "Ибупрофен",
  "categoryId": "...",
  "brand": "optional",
  "notes": "optional",
  "importance": "HIGH",
  "usageCycleDays": 30,
  "nextCheckAt": "2026-06-28T12:00:00.000Z",
  "reminderEnabled": true
}
```

All update fields are optional. Omitted fields are preserved. Sending
`usageCycleDays` without `nextCheckAt` recalculates the next check date from the
current item status; sending `nextCheckAt: null` clears the explicit schedule.
Archiving an item also completes its open shopping list entry.

```http
GET /api/reminders/in-app
GET /api/reminders/in-app?days=7
```

Returns due and upcoming in-app reminders scoped to the authenticated user.
The response includes item and category checks whose reminders are
enabled and whose `nextCheckAt` is due or falls inside the requested upcoming
window.

```json
[
  {
    "id": "ITEM:item-id",
    "entityId": "item-id",
    "entityType": "ITEM",
    "title": "Кофе",
    "nextCheckAt": "2026-06-28T12:00:00.000Z",
    "timing": "UPCOMING"
  }
]
```

`PATCH /api/categories/:id` and
`PATCH /api/items/:id` accept `usageCycleDays`, `nextCheckAt`, and
`reminderEnabled` so the webapp can configure check settings without renaming
the entity.

`GET /api/categories?archived=true` and `GET /api/items?archived=true` return
archived records for the authenticated user. Restoring a category also restores
items that were archived by that category archive action. Restoring an item
requires its category to be active. Deleting categories or items through these
endpoints is allowed only for archived records. Deleting an active owned
category or item returns `409` with `CATEGORY_NOT_ARCHIVED` or
`ITEM_NOT_ARCHIVED`; unknown or cross-user ids still return `404`.

## Shopping List

```http
GET /api/shopping-list
POST /api/shopping-list
PATCH /api/shopping-list/:id
POST /api/shopping-list/:id/complete
POST /api/shopping-list/:id/reopen
DELETE /api/shopping-list/:id
DELETE /api/shopping-list/completed
```

Completing a shopping list entry linked to an item marks the entry completed and
sets the item back to `IN_STOCK`.

Reopening a completed entry reverses the completion ("undo bought"). The client
passes the item state captured before completion:

```json
{
  "previousStatus": "LOW",
  "previousLastBoughtAt": "2026-06-21T10:00:00.000Z"
}
```

Both fields are optional. `previousStatus` must be a valid item status. The
entry becomes active again (`isCompleted: false`, `completedAt: null`); when the
entry is linked to an item and `previousStatus` is provided, the item status,
`lastBoughtAt` and `nextCheckAt` are restored accordingly. Reopening an entry
that is not completed returns `404` with `SHOPPING_LIST_ITEM_NOT_FOUND`.

Manual entries are created without `itemId`:

```json
{
  "title": "Молоко",
  "categoryId": "..."
}
```

`categoryId` is optional.

Manual entries can be updated and deleted. Shopping list entries linked to a
tracked item are managed by item status and cannot be manually patched or
deleted through the shopping list endpoints.

Deleting completed entries removes only completed shopping list rows for the
current authenticated user.

## Recommendations

```http
GET  /api/recommendations?itemId=...
POST /api/recommendations/:id/accept
POST /api/recommendations/:id/dismiss
POST /api/recommendations/:id/hide-similar
```

Recommendations are deterministic rule-based suggestions generated from the
authenticated user's existing items. No LLM or external recommendation service
is used.

`GET /api/recommendations?itemId=...` returns up to five suggestions for an
active item owned by the current user:

```json
[
  {
    "id": "...",
    "ruleId": "coffee-basics",
    "suggestedItem": "Фильтры для кофе",
    "categoryHint": "Продукты"
  }
]
```

`POST /api/recommendations/:id/accept` creates the suggested item only after
explicit user action. Body is optional:

```json
{
  "categoryId": "..."
}
```

When `categoryId` is omitted, the API adds the item to the trigger item's
category. The backend recalculates the recommendation, suppresses duplicates by
normalized name, and never trusts user identity from the body or query string.

`POST /api/recommendations/:id/dismiss` stores a dismissal for the current user
so the same rule suggestion is not shown again:

```json
{
  "dismissed": true
}
```

`POST /api/recommendations/:id/hide-similar` stores a rule-family dismissal for
the current user so all current suggestions from the same rule are hidden:

```json
{
  "hidden": true,
  "ruleId": "coffee-basics"
}
```

Recommendation dismissals are scoped by the authenticated user. A family
dismissal uses the same deterministic rule cycle semantics as single-suggestion
dismissal: suggestions can appear again after a new relevant item cycle starts.

## Export

```http
GET /api/export/json
```

Exports authenticated user data as JSON. Product records are scoped to rows
created by the authenticated user (`userId`). Shared workspace data created by
other members is not exported; only membership and owned-workspace metadata is
included for context.

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-06-16T20:00:00.000Z",
  "data": {
    "user": {},
    "categories": [],
    "items": [],
    "shoppingListItems": [],
    "reminders": [],
    "checkSessions": [],
    "recommendationDismissals": [],
    "workspaceMemberships": [],
    "ownedWorkspaces": []
  }
}
```

The export endpoint is read-only, rate-limited per authenticated user, and
always uses the bearer auth context.

## Check Sessions

```http
POST /api/check/category/:categoryId/start
GET  /api/check/session/active
GET  /api/check/session/:sessionId
POST /api/check/session/:sessionId/item/:itemId/status
POST /api/check/session/:sessionId/complete
POST /api/check/session/:sessionId/cancel
```

`GET /api/check/session/active` returns the latest unfinished check session for
the authenticated user, or `null` when there is no active session.

Starting a category check session snapshots active, non-archived, non-`PAUSED`
items from the category. Updating an item status reuses
the same backend item status workflow as the webapp cards and bot callbacks.

Status body:

```json
{
  "status": "LOW"
}
```

Supported check statuses:

```text
IN_STOCK
LOW
NEED_BUY
```

## Errors

Errors use this shape:

```json
{
  "error": {
    "code": "ITEM_NOT_FOUND",
    "message": "Item was not found."
  }
}
```

## Service

```http
GET /health
GET /health/detailed
```

`GET /health` is a lightweight liveness check for platform health probes.
`GET /health/detailed` additionally checks database connectivity and returns
`503` when Postgres is unavailable. It is intended for deployment smoke and
manual diagnostics.
