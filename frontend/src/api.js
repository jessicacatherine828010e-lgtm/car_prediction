// Thin client for the Flask API. In dev, Vite proxies /api to http://127.0.0.1:5000.
const BASE = import.meta.env.VITE_API_URL || "";

export class ApiError extends Error {
  constructor(message, { status = 0, fields = {} } = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function request(path, options) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, options);
  } catch {
    throw new ApiError("Can't reach the prediction server. Start the backend with: python backend/app.py");
  }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON response */ }
  if (!res.ok) {
    throw new ApiError(data?.error || `Server responded with ${res.status}.`, { status: res.status, fields: data?.fields || {} });
  }
  return data;
}

export const api = {
  summary: () => request("/api/summary"),
  options: () => request("/api/options"),
  eda: () => request("/api/eda"),
  metrics: () => request("/api/metrics"),
  predict: (payload) =>
    request("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
  visualization: (name) => `${BASE}/api/visualizations/${name}`,
};
