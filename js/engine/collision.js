(function () {
  window.GhostTrain = window.GhostTrain || {};

  function getTileChar(state, col, row) {
    if (!state || !state.map) return '#';
    if (row < 0 || row >= state.rows || col < 0 || col >= state.cols) return '#';
    return state.map[row][col];
  }

  function isTileSolid(state, col, row, options = {}) {
    const ch = getTileChar(state, col, row);
    if (ch === '#' || ch === 'W' || ch === 'S' || ch === 'L') return true;
    if (ch === 'A') {
      // Normal-only obstacle
      return (options.reality || state.reality) === 'normal';
    }
    if (ch === 'B') {
      // Haunted-only obstacle
      return (options.reality || state.reality) === 'haunted';
    }
    if (ch === 'V') {
      return !state.vaultUnlocked;
    }
    if (ch === 'D') {
      return true; // Interact with E at the door
    }
    return false;
  }

  function isTileOpaque(state, col, row) {
    const ch = getTileChar(state, col, row);
    if (ch === '#' || ch === 'W' || ch === 'D') return true;
    if (ch === 'V' && !state.vaultUnlocked) return true;
    if (ch === 'A' && state.reality === 'normal') return true;
    if (ch === 'B' && state.reality === 'haunted') return true;
    return false;
  }

  function circleIntersectsSolid(state, cx, cy, radius, options = {}) {
    const TILE = window.GhostTrain.TILE;
    const minC = Math.floor((cx - radius) / TILE);
    const maxC = Math.floor((cx + radius) / TILE);
    const minR = Math.floor((cy - radius) / TILE);
    const maxR = Math.floor((cy + radius) / TILE);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!isTileSolid(state, c, r, options)) continue;
        const rx = c * TILE;
        const ry = r * TILE;
        const closestX = Math.max(rx, Math.min(cx, rx + TILE));
        const closestY = Math.max(ry, Math.min(cy, ry + TILE));
        const dx = cx - closestX;
        const dy = cy - closestY;
        if (dx * dx + dy * dy < radius * radius) {
          return true;
        }
      }
    }
    return false;
  }

  function moveCircleWithCollision(state, entity, dx, dy, radius, options = {}) {
    let moved = false;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
    const sx = dx / steps;
    const sy = dy / steps;

    for (let i = 0; i < steps; i++) {
      if (sx !== 0) {
        if (!circleIntersectsSolid(state, entity.x + sx, entity.y, radius, options)) {
          entity.x += sx;
          moved = true;
        }
      }
      if (sy !== 0) {
        if (!circleIntersectsSolid(state, entity.x, entity.y + sy, radius, options)) {
          entity.y += sy;
          moved = true;
        }
      }
    }
    return moved;
  }

  function hasLineOfSight(state, x1, y1, x2, y2) {
    const TILE = window.GhostTrain.TILE;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(dist / 12));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const col = Math.floor(px / TILE);
      const row = Math.floor(py / TILE);
      if (isTileOpaque(state, col, row)) return false;
    }
    return true;
  }

  function findNextStep(state, startX, startY, goalX, goalY, options = {}) {
    const TILE = window.GhostTrain.TILE;
    const sCol = Math.floor(startX / TILE);
    const sRow = Math.floor(startY / TILE);
    const gCol = Math.floor(goalX / TILE);
    const gRow = Math.floor(goalY / TILE);

    if (sCol === gCol && sRow === gRow) {
      return { x: goalX, y: goalY };
    }

    const cols = state.cols;
    const rows = state.rows;
    const total = cols * rows;
    const visited = new Uint8Array(total);
    const parent = new Int32Array(total);
    parent.fill(-1);

    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const startIdx = sRow * cols + sCol;
    const goalIdx = gRow * cols + gCol;
    queue[tail++] = startIdx;
    visited[startIdx] = 1;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    let found = false;
    let closestIdx = startIdx;
    let closestDist = Math.hypot(gCol - sCol, gRow - sRow);

    while (head < tail) {
      const cur = queue[head++];
      if (cur === goalIdx) {
        found = true;
        break;
      }
      const cr = Math.floor(cur / cols);
      const cc = cur % cols;
      const d = Math.hypot(gCol - cc, gRow - cr);
      if (d < closestDist) {
        closestDist = d;
        closestIdx = cur;
      }

      for (let i = 0; i < 4; i++) {
        const nc = cc + dirs[i][0];
        const nr = cr + dirs[i][1];
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (visited[nIdx]) continue;
        if (nIdx !== goalIdx && isTileSolid(state, nc, nr, options)) continue;
        visited[nIdx] = 1;
        parent[nIdx] = cur;
        queue[tail++] = nIdx;
      }
    }

    let stepIdx = found ? goalIdx : closestIdx;
    if (stepIdx === startIdx) {
      return { x: goalX, y: goalY };
    }

    while (parent[stepIdx] !== -1 && parent[stepIdx] !== startIdx) {
      stepIdx = parent[stepIdx];
    }

    const nextRow = Math.floor(stepIdx / cols);
    const nextCol = stepIdx % cols;
    return {
      x: (nextCol + 0.5) * TILE,
      y: (nextRow + 0.5) * TILE
    };
  }

  function findRandomOpenTile(state, minCol = 1, maxCol = null, excludeNear = null, minDist = 180) {
    const TILE = window.GhostTrain.TILE;
    const hiCol = maxCol === null ? state.cols - 2 : maxCol;
    const candidates = [];
    for (let r = 1; r < state.rows - 1; r++) {
      for (let c = minCol; c <= hiCol; c++) {
        if (isTileSolid(state, c, r)) continue;
        const x = (c + 0.5) * TILE;
        const y = (r + 0.5) * TILE;
        if (excludeNear && Math.hypot(x - excludeNear.x, y - excludeNear.y) < minDist) continue;
        candidates.push({ col: c, row: r, x, y });
      }
    }
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  window.GhostTrain.collision = {
    getTileChar,
    isTileSolid,
    isTileOpaque,
    circleIntersectsSolid,
    moveCircleWithCollision,
    hasLineOfSight,
    findNextStep,
    findRandomOpenTile
  };
})();
