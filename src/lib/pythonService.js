export function pythonServiceUrl(path) {
  const configured = process.env.PYTHON_SERVICE_URL;
  if (process.env.VERCEL === "1") {
    if (!configured) throw new Error("Python API is not configured for Vercel. Deploy the FastAPI service and set PYTHON_SERVICE_URL to its HTTPS /assistant endpoint.");
    const parsed = new URL(configured);
    if (parsed.protocol !== "https:" || ["localhost", "127.0.0.1", "0.0.0.0"].includes(parsed.hostname)) {
      throw new Error("PYTHON_SERVICE_URL must point to the deployed HTTPS Python service, not localhost.");
    }
  }
  const base = (configured || "http://127.0.0.1:8000/assistant").replace(/\/assistant\/?$/, "").replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
