import api from "./api/client";

const backendOrigin = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

function readCookie(name) {
  const cookie = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${name}=`));

  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null;
}

async function readError(response) {
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const payload = await response.json().catch(() => null);
    return payload?.message || `Request failed (${response.status}).`;
  }

  return (await response.text().catch(() => "")) || `Request failed (${response.status}).`;
}

/**
 * Consume Laravel's Server-Sent Events stream using fetch.
 * The endpoint is POST and uses Sanctum cookie authentication, so EventSource
 * is not suitable here.
 */
async function streamChat(question, conversationId, { onToken, onEvent, signal } = {}) {
  // Ensure the SPA CSRF cookie exists before making the stateful POST request.
  await api.get("/sanctum/csrf-cookie", { baseURL: backendOrigin });

  const xsrfToken = readCookie("XSRF-TOKEN");
  const response = await fetch(`${backendOrigin}/api/chat/stream`, {
    method: "POST",
    credentials: "include",
    signal,
    headers: {
      Accept: "text/event-stream",
      "Content-Type": "application/json",
      ...(xsrfToken ? { "X-XSRF-TOKEN": xsrfToken } : {}),
    },
    body: JSON.stringify({
      question,
      conversation_id: conversationId ?? null,
    }),
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  if (!response.body) {
    throw new Error("Your browser does not support streamed responses.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let currentEvent = "message";
  let dataLines = [];
  let receivedDone = false;
  const result = { conversation_id: conversationId ?? null, sources: [], model: null };

  const dispatchEvent = () => {
    if (dataLines.length === 0) {
      currentEvent = "message";
      return;
    }

    const rawData = dataLines.join("\n");
    dataLines = [];

    let payload;
    try {
      payload = JSON.parse(rawData);
    } catch {
      currentEvent = "message";
      return;
    }

    const event = { type: currentEvent, ...payload };
    onEvent?.(event);

    switch (currentEvent) {
      case "token":
        if (typeof payload.token === "string") onToken?.(payload.token);
        break;
      case "conversation":
        result.conversation_id = payload.conversation_id ?? result.conversation_id;
        break;
      case "sources":
        result.sources = Array.isArray(payload.sources) ? payload.sources : [];
        break;
      case "done":
        receivedDone = true;
        result.conversation_id = payload.conversation_id ?? result.conversation_id;
        result.sources = Array.isArray(payload.sources) ? payload.sources : result.sources;
        result.model = payload.model ?? null;
        break;
      case "error":
        throw new Error(payload.message || "The AI response could not be completed.");
      default:
        break;
    }

    currentEvent = "message";
  };

  const processLine = (line) => {
    if (line === "") {
      dispatchEvent();
      return;
    }
    if (line.startsWith(":")) return;

    const separator = line.indexOf(":");
    const field = separator === -1 ? line : line.slice(0, separator);
    const value = separator === -1 ? "" : line.slice(separator + 1).replace(/^ /, "");

    if (field === "event") currentEvent = value;
    if (field === "data") dataLines.push(value);
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      lines.forEach(processLine);
    }

    buffer += decoder.decode();
    if (buffer) processLine(buffer);
    dispatchEvent();

    if (!receivedDone && !signal?.aborted) {
      throw new Error("The connection ended before the AI response completed.");
    }

    return result;
  } finally {
    reader.releaseLock();
  }
}

const CHUNK_SIZE = 2 * 1024 * 1024;

function uploadFingerprint(file) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

async function uploadDocumentInChunks(file, onProgress = () => {}) {
  if (!(file instanceof File)) throw new Error("Please choose a valid file.");
  if (file.size < 1 || file.size > 100 * 1024 * 1024) {
    throw new Error("Files must be between 1 byte and 100 MB.");
  }
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!["pdf", "docx", "txt", "md"].includes(extension)) {
    throw new Error("Only PDF, DOCX, TXT and MD files are supported.");
  }

  const storageKey = `documind-upload:${uploadFingerprint(file)}`;
  let uploadId = localStorage.getItem(storageKey);
  if (!uploadId) {
    uploadId = crypto.randomUUID();
    localStorage.setItem(storageKey, uploadId);
  }

  const initialized = await api.post("/documents/uploads", {
    upload_id: uploadId,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type || null,
  });
  const session = initialized.data;
  const uploaded = new Set(session.received_chunks || []);
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  let completedBytes = [...uploaded].reduce((sum, index) => {
    const start = index * CHUNK_SIZE;
    return sum + Math.max(0, Math.min(CHUNK_SIZE, file.size - start));
  }, 0);
  onProgress({ phase: "uploading", loaded: completedBytes, total: file.size, percent: Math.round(completedBytes / file.size * 100) });

  for (let index = 0; index < totalChunks; index += 1) {
    if (uploaded.has(index)) continue;
    const start = index * CHUNK_SIZE;
    const chunk = file.slice(start, Math.min(start + CHUNK_SIZE, file.size));
    const body = new FormData();
    body.append("chunk", chunk, `${file.name}.part-${index}`);
    await api.post(`/documents/uploads/${uploadId}/chunks/${index}`, body, {
      timeout: 60000,
    });
    completedBytes += chunk.size;
    onProgress({ phase: "uploading", loaded: completedBytes, total: file.size, percent: Math.round(completedBytes / file.size * 100) });
  }

  onProgress({ phase: "queued", loaded: file.size, total: file.size, percent: 100 });
  const completed = await api.post(`/documents/uploads/${uploadId}/complete`, {}, { timeout: 60000 });
  localStorage.removeItem(storageKey);
  return { data: completed.data.document };
}

export const documentApi = {
  list: () => api.get("/documents"),
  upload: uploadDocumentInChunks,
  uploadStatus: (uploadId) => api.get(`/documents/uploads/${uploadId}`),
  delete: (id) => api.delete(`/documents/${id}`),
};

export const chatApi = {
  send: (question, conversation_id = null) =>
    api.post("/chat", { question, conversation_id }),
  sendStream: streamChat,
  conversations: () => api.get("/conversations"),
  history: (id) => api.get(`/conversations/${id}`),
};

export const dashboardApi = {
  get: (config = {}) => api.get("/dashboard", config),
};

export const settingsApi = {
  get: () => api.get("/settings"),
  update: (data) => api.put("/settings", data),
};

export const profileApi = {
  get: () => api.get("/me"),
};

export default api;