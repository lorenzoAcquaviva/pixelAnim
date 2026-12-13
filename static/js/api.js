// ── API ──────────────────────────────────────────────────────────────────────
const api = {
  // Solo le animazioni visibili all'utente collegato (users.js): l'admin le vede tutte,
  // l'utente base solo le proprie. Il filtro è solo nell'interfaccia.
  async getAnimations() {
    const user = window.Auth ? await Auth.ready : null;
    if (!user) return [];
    const r = await fetch('/api/animations');
    const list = await r.json();
    return user.role === 'admin' ? list : list.filter(a => a.owner_id === user.id);
  },
  async createAnimation(name, width, height = 8) {
    const r = await fetch('/api/animations', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({name, width: parseInt(width, 10), height: parseInt(height, 10),
                            owner_id: window.Auth && Auth.user ? Auth.user.id : null})
    });
    return r.json();
  },
  async renameAnimation(id, name) {
    return fetch(`/api/animations/${id}`, {
      method: 'PATCH',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({name})
    });
  },
  async deleteAnimation(id) {
    return fetch(`/api/animations/${id}`, {method: 'DELETE'});
  },
  async getFrames(animId) {
    const r = await fetch(`/api/animations/${animId}/frames`);
    return r.json();
  },
  async addFrame(animId, copyFrom = null) {
    const url = copyFrom !== null
      ? `/api/animations/${animId}/frames?copy_from=${copyFrom}`
      : `/api/animations/${animId}/frames`;
    const r = await fetch(url, {method: 'POST'});
    return r.json();
  },
  async saveFrame(animId, frameIndex, pixels) {
    return fetch(`/api/animations/${animId}/frames/${frameIndex}`, {
      method: 'PUT',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({pixels})
    });
  },
  async deleteFrame(animId, frameIndex) {
    return fetch(`/api/animations/${animId}/frames/${frameIndex}`, {method:'DELETE'});
  }
};
