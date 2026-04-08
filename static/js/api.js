async function jsonOrError(response, fallback) {
  if (response.ok) {
    return response.json();
  }
  const payload = await response.json().catch(() => ({ error: fallback }));
  throw new Error(payload.error || fallback);
}

export async function fetchState() {
  const response = await fetch("/api/state");
  return jsonOrError(response, "Failed to fetch game state");
}

export async function fetchLegalMoves(from) {
  const response = await fetch(`/api/legal-moves?from=${encodeURIComponent(from)}`);
  return jsonOrError(response, "Failed to fetch legal moves");
}

export async function postMove(payload) {
  const response = await fetch("/api/move", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return jsonOrError(response, "Move failed");
}

export async function resetGame() {
  const response = await fetch("/api/reset", { method: "POST" });
  return jsonOrError(response, "Failed to reset game");
}
