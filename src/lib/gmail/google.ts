export const GMAIL_READONLY_SCOPE =
  "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.events.readonly";

export type GoogleTokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type: string;
  error?: string;
  error_description?: string;
};

export type GmailProfile = {
  emailAddress: string;
  historyId: string;
};

export type GmailMessageMetadata = {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: {
    headers?: Array<{ name: string; value: string }>;
  };
};

export type GmailHistory = {
  id: string;
  messagesAdded?: Array<{ message: { id: string } }>;
  messagesDeleted?: Array<{ message: { id: string } }>;
  labelsAdded?: Array<{ message: { id: string } }>;
  labelsRemoved?: Array<{ message: { id: string } }>;
};

export type GmailHistoryResponse = {
  history?: GmailHistory[];
  nextPageToken?: string;
  historyId: string;
};

export class GoogleApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly googleCode?: string
  ) {
    super(message);
    this.name = "GoogleApiError";
  }
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export function getGoogleOAuthConfig() {
  return {
    clientId: requiredEnv("GOOGLE_CLIENT_ID"),
    clientSecret: requiredEnv("GOOGLE_CLIENT_SECRET"),
    redirectUri: requiredEnv("GOOGLE_REDIRECT_URI"),
  };
}

export function createGoogleAuthorizationUrl(state: string): string {
  const config = getGoogleOAuthConfig();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GMAIL_READONLY_SCOPE);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);
  return url.toString();
}

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as {
    error?: string | { message?: string; status?: string };
    error_description?: string;
  };

  if (!response.ok) {
    const message =
      typeof body.error === "string"
        ? body.error_description || body.error
        : body.error?.message || `Google API request failed (${response.status}).`;
    const code = typeof body.error === "string" ? body.error : body.error?.status;
    throw new GoogleApiError(message, response.status, code);
  }

  return body as T;
}

export async function exchangeAuthorizationCode(
  code: string
): Promise<GoogleTokenResponse> {
  const config = getGoogleOAuthConfig();
  const body = new URLSearchParams({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
    grant_type: "authorization_code",
  });

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  return readJson<GoogleTokenResponse>(response);
}

export async function refreshGoogleAccessToken(
  refreshToken: string
): Promise<GoogleTokenResponse> {
  const config = getGoogleOAuthConfig();
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  return readJson<GoogleTokenResponse>(response);
}

export async function gmailApiRequest<T>(
  accessToken: string,
  path: string
): Promise<T> {
  const response = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/${path}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );
  return readJson<T>(response);
}

export async function getGmailProfile(
  accessToken: string
): Promise<GmailProfile> {
  return gmailApiRequest<GmailProfile>(accessToken, "profile");
}

export async function listInboxMessageIds(
  accessToken: string,
  maxResults = 50
): Promise<string[]> {
  const params = new URLSearchParams({ labelIds: "INBOX", maxResults: String(maxResults) });
  const response = await gmailApiRequest<{
    messages?: Array<{ id: string }>;
  }>(accessToken, `messages?${params.toString()}`);
  return (response.messages ?? []).map((message) => message.id);
}

export async function getMessageMetadata(
  accessToken: string,
  messageId: string
): Promise<GmailMessageMetadata> {
  const params = new URLSearchParams({ format: "metadata" });
  for (const name of ["From", "To", "Subject", "Date"]) {
    params.append("metadataHeaders", name);
  }
  return gmailApiRequest<GmailMessageMetadata>(
    accessToken,
    `messages/${encodeURIComponent(messageId)}?${params.toString()}`
  );
}

export async function listGmailHistory(
  accessToken: string,
  startHistoryId: string,
  pageToken?: string
): Promise<GmailHistoryResponse> {
  const params = new URLSearchParams({
    startHistoryId,
    maxResults: "500",
  });
  for (const type of ["messageAdded", "messageDeleted", "labelAdded", "labelRemoved"]) {
    params.append("historyTypes", type);
  }
  if (pageToken) params.set("pageToken", pageToken);

  return gmailApiRequest<GmailHistoryResponse>(
    accessToken,
    `history?${params.toString()}`
  );
}

export async function revokeGoogleToken(refreshToken: string): Promise<void> {
  const response = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token: refreshToken }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Google token revocation failed (${response.status}).`);
  }
}
