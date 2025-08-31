// Regras: Cada turno, compre 1, invoque 1 monstro, ataque 1 vez. Magias fornecem buffs ou compra.

const state = {
  lp: { me: 4000, op: 4000 },
  turn: "me",
  selectedHandIndex: null,
  selectedMonsterIndex: null,
  me: {
    deck: [],
    hand: [],
    monsters: [null, null, null, null, null],
    spells: [null, null, null, null, null],
  },
  op: {
    deck: [],
    hand: [],
    monsters: [null, null, null, null, null],
    spells: [null, null, null, null, null],
  },
  flags: {
    summonedThisTurn: false,
    attackedThisTurn: false,
    castThisTurn: false,
  },
  data: null,
};

const el = (sel) => document.querySelector(sel);
const $ = (sel) => Array.from(document.querySelectorAll(sel));

async function loadData() {
  const res = await fetch("src/data/cards.json");
  const data = await res.json();
  state.data = data;

  // clone decks
  state.me.deck = shuffle(JSON.parse(JSON.stringify(data.decks.player)));
  state.op.deck = shuffle(JSON.parse(JSON.stringify(data.decks.opponent)));

  updateCounts();
  renderAll();
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function updateCounts() {
  el("#me-deck-count").textContent = state.me.deck.length;
  el("#op-deck-count").textContent = state.op.deck.length;
  el("#me-hand-count").textContent = state.me.hand.length;
  el("#op-hand-count").textContent = state.op.hand.length;
  el("#lp-me").textContent = state.lp.me;
  el("#lp-op").textContent = state.lp.op;
  el("#btn-summon").disabled = !(
    state.selectedHandIndex != null &&
    state.me.hand[state.selectedHandIndex]?.type === "monster" &&
    !state.flags.summonedThisTurn
  );
  el("#btn-attack").disabled = !(
    state.selectedMonsterIndex != null && !state.flags.attackedThisTurn
  );
  el("#btn-cast").disabled = !(
    state.selectedHandIndex != null &&
    state.me.hand[state.selectedHandIndex]?.type === "spell" &&
    !state.flags.castThisTurn
  );
}

function renderAll() {
  renderHand();
  renderZones("#me-monsters", state.me.monsters);
  renderZones("#me-spells", state.me.spells);
  renderZones("#op-monsters", state.op.monsters, true);
  renderZones("#op-spells", state.op.spells, true);
}

function cardView(card) {
  const front = document.createElement("div");
  front.className = "card-face card-front";
  front.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;height:100%">
      <img src="${card.img}" alt="${
    card.name
  }" style="width:60px;height:60px;object-fit:contain;margin-top:4px" />
      <div>${card.name}</div>
      ${
        card.type === "monster"
          ? `<div class="stats"><span>ATK ${card.atk}</span><span>DEF ${card.def}</span></div>`
          : `<div class="stats"><span>MAGIA</span></div>`
      }
    </div>`;
  const back = document.createElement("div");
  back.className = "card-face card-back";
  const inner = document.createElement("div");
  inner.className = "card-inner";
  inner.append(front, back);
  const cardEl = document.createElement("div");
  cardEl.className = "card";
  cardEl.appendChild(inner);
  return cardEl;
}

function renderHand() {
  const wrap = el("#hand");
  wrap.innerHTML = "";
  state.me.hand.forEach((card, idx) => {
    const node = cardView(card);
    node.addEventListener("click", () => {
      state.selectedHandIndex = idx;
      updateCounts();
      highlightSelection();
    });
    wrap.appendChild(node);
  });
  highlightSelection();
}

function highlightSelection() {
  $("#hand .card").forEach((c, i) => {
    c.style.outline =
      i === state.selectedHandIndex ? "2px solid #ffd15a" : "none";
  });
  $("#me-monsters .zone").forEach((z, i) => {
    z.style.outline =
      i === state.selectedMonsterIndex
        ? "2px solid #ffd15a"
        : "1px dashed rgba(255,255,255,.3)";
  });
}

function renderZones(selector, arr, facedown = false) {
  const wrap = el(selector);
  wrap.innerHTML = "";
  arr.forEach((card, i) => {
    const z = document.createElement("div");
    z.className = "zone";
    if (card) {
      const node = facedown ? facedownCard() : cardView(card);
      if (selector.startsWith("#me-monsters")) {
        node.addEventListener("click", () => {
          state.selectedMonsterIndex = i;
          updateCounts();
          highlightSelection();
        });
      }
      z.appendChild(node);
    } else {
      z.textContent = "";
    }
    wrap.appendChild(z);
  });
}

function facedownCard() {
  const inner = document.createElement("div");
  inner.className = "card-inner";
  const back = document.createElement("div");
  back.className = "card-face card-back";
  const front = document.createElement("div");
  front.className = "card-face card-front";
  front.style.transform = "rotateY(180deg)";
  inner.append(front, back);
  const cardEl = document.createElement("div");
  cardEl.className = "card";
  cardEl.appendChild(inner);
  return cardEl;
}

function draw(player = "me") {
  const P = state[player];
  if (P.deck.length === 0) return;
  const c = P.deck.shift();
  P.hand.push(c);
  updateCounts();
  renderAll();
}

function summon() {
  if (state.flags.summonedThisTurn) return;
  const idx = state.selectedHandIndex;
  if (idx == null) return;
  const card = state.me.hand[idx];
  if (!card || card.type !== "monster") return;
  const slot = state.me.monsters.findIndex((x) => !x);
  if (slot < 0) return;
  state.me.monsters[slot] = card;
  state.me.hand.splice(idx, 1);
  state.selectedHandIndex = null;
  state.flags.summonedThisTurn = true;
  updateCounts();
  renderAll();
}

function castSpell() {
  if (state.flags.castThisTurn) return;
  const idx = state.selectedHandIndex;
  const card = state.me.hand[idx];
  if (!card || card.type !== "spell") return;

  if (
    card.name.includes("Draw") ||
    (card.effect || "").toLowerCase().includes("draw")
  ) {
    draw("me");
    draw("me");
  } else if ((card.effect || "").includes("+500 ATK")) {
    const i =
      state.selectedMonsterIndex ?? state.me.monsters.findIndex(Boolean);
    if (i >= 0) state.me.monsters[i].atk += 500;
  } else if ((card.effect || "").includes("+500 DEF")) {
    const i =
      state.selectedMonsterIndex ?? state.me.monsters.findIndex(Boolean);
    if (i >= 0) state.me.monsters[i].def += 500;
  }

  const slot = state.me.spells.findIndex((x) => !x);
  if (slot >= 0) state.me.spells[slot] = card;
  state.me.hand.splice(idx, 1);
  setTimeout(() => {
    state.me.spells[slot] = null;
    renderAll();
  }, 800);
  state.flags.castThisTurn = true;
  state.selectedHandIndex = null;
  updateCounts();
  renderAll();
}

function attack() {
  if (state.flags.attackedThisTurn) return;
  const i = state.selectedMonsterIndex;
  if (i == null) return;
  const my = state.me.monsters[i];
  if (!my) return;

  const j = state.op.monsters.findIndex(Boolean);
  if (j >= 0) {
    const op = state.op.monsters[j];
    const diff = my.atk - op.atk;
    if (diff > 0) {
      state.lp.op -= diff;
      state.op.monsters[j] = null;
    } else if (diff < 0) {
      state.lp.me += diff;
      state.me.monsters[i] = null;
    } // diff negative
    else {
      state.op.monsters[j] = null;
      state.me.monsters[i] = null;
    }
  } else {
    state.lp.op -= my.atk;
  }
  state.flags.attackedThisTurn = true;
  checkEnd();
  updateCounts();
  renderAll();
}

function checkEnd() {
  if (state.lp.me <= 0 || state.lp.op <= 0) {
    const win = state.lp.me > state.lp.op;
    (win
      ? document.getElementById("sfx-win")
      : document.getElementById("sfx-lose")
    ).play();
    alert(win ? "Você venceu!" : "Você perdeu!");
    resetGame();
  }
}

function endTurn() {
  state.turn = state.turn === "me" ? "op" : "me";
  state.flags = {
    summonedThisTurn: false,
    attackedThisTurn: false,
    castThisTurn: false,
  };
  if (state.turn === "op") {
    cpuTurn();
  }
  updateCounts();
}

function cpuTurn() {
  draw("op");
  const idx = state.op.hand.findIndex((c) => c.type === "monster");
  if (idx >= 0) {
    const slot = state.op.monsters.findIndex((x) => !x);
    if (slot >= 0) {
      state.op.monsters[slot] = state.op.hand.splice(idx, 1)[0];
    }
  }

  const j = state.op.monsters.findIndex(Boolean);
  if (j >= 0) {
    const op = state.op.monsters[j];
    const i = state.me.monsters.findIndex(Boolean);
    if (i >= 0) {
      const my = state.me.monsters[i];
      const diff = op.atk - my.atk;
      if (diff > 0) {
        state.lp.me -= diff;
        state.me.monsters[i] = null;
      } else if (diff < 0) {
        state.lp.op += diff;
        state.op.monsters[j] = null;
      } else {
        state.op.monsters[j] = null;
        state.me.monsters[i] = null;
      }
    } else {
      state.lp.me -= op.atk;
    }
  }
  checkEnd();
  state.turn = "me";
}

function resetGame() {
  state.lp = { me: 4000, op: 4000 };
  state.turn = "me";
  state.selectedHandIndex = null;
  state.selectedMonsterIndex = null;
  state.me = {
    deck: [],
    hand: [],
    monsters: [null, null, null, null, null],
    spells: [null, null, null, null, null],
  };
  state.op = {
    deck: [],
    hand: [],
    monsters: [null, null, null, null, null],
    spells: [null, null, null, null, null],
  };
  loadData();
}

function wireUI() {
  el("#btn-draw").addEventListener("click", () => draw("me"));
  el("#btn-op-draw").addEventListener("click", () => draw("op"));
  el("#btn-summon").addEventListener("click", summon);
  el("#btn-attack").addEventListener("click", attack);
  el("#btn-cast").addEventListener("click", castSpell);
  el("#btn-end").addEventListener("click", endTurn);
  el("#btn-start").addEventListener("click", () => {
    const bgm = document.getElementById("bgm");
    if (bgm.paused) bgm.play();
    else bgm.pause();
  });
  el("#btn-gallery").addEventListener("click", openGallery);
  el("#btn-close-gallery").addEventListener("click", closeGallery);
}

function openGallery() {
  const g = el("#gallery");
  const grid = el("#gallery-grid");
  grid.innerHTML = "";

  const files = ASSET_LIST;
  files.forEach((path) => {
    const fig = document.createElement("figure");
    const ext = path.split(".").pop().toLowerCase();
    if (["png", "jpg", "jpeg", "gif", "ico", "cur"].includes(ext)) {
      const img = document.createElement("img");
      img.src = path;
      img.alt = path;
      img.style.width = "100%";
      img.style.height = "120px";
      img.style.objectFit = "contain";
      fig.appendChild(img);
    } else if (["mp3", "wav", "ogg"].includes(ext)) {
      const a = document.createElement("audio");
      a.controls = true;
      a.src = path;
      fig.appendChild(a);
    } else if (["mp4", "webm"].includes(ext)) {
      const v = document.createElement("video");
      v.controls = true;
      v.src = path;
      v.width = 200;
      fig.appendChild(v);
    } else {
      const p = document.createElement("pre");
      p.textContent = path;
      fig.appendChild(p);
    }
    const cap = document.createElement("figcaption");
    cap.textContent = path.replace("src/assets/", "");
    fig.appendChild(cap);
    grid.appendChild(fig);
  });
  g.classList.remove("hidden");
}

function closeGallery() {
  el("#gallery").classList.add("hidden");
}

const ASSET_LIST = [
  "src/assets/audios/egyptian_duel.mp3",
  "src/assets/audios/lose.wav",
  "src/assets/audios/win.wav",
  "src/assets/cursor/cursor.cur",
  "src/assets/cursor/yamiyugicursorGLOW.png",
  "src/assets/cursor/yugicursor.png",
  "src/assets/favicon/Favicon.ico",
  "src/assets/icons/card-back.png",
  "src/assets/icons/card-front.png",
  "src/assets/icons/dragon.png",
  "src/assets/icons/exodia.png",
  "src/assets/icons/eye.jpg",
  "src/assets/icons/magician.png",
  "src/assets/icons/millenium.png",
  "src/assets/icons/millenium2.png",
  "src/assets/rpg/background-image-golden.png",
  "src/assets/rpg/background-image-golden2.png",
  "src/assets/rpg/background-image-grey.png",
  "src/assets/rpg/background-image.png",
  "src/assets/rpg/border-image-golden.png",
  "src/assets/rpg/border-image-golden2.png",
  "src/assets/rpg/border-image-grey.png",
  "src/assets/rpg/border-image.png",
  "src/assets/rpg/button-background.png",
  "src/assets/rpg/button-down.png",
  "src/assets/rpg/button-golden-down.png",
  "src/assets/rpg/button-golden-hover.png",
  "src/assets/rpg/button-golden-left.png",
  "src/assets/rpg/button-golden-right.png",
  "src/assets/rpg/button-golden.png",
  "src/assets/rpg/button-hover.png",
  "src/assets/rpg/button.png",
  "src/assets/rpg/checkbox-golden-off.png",
  "src/assets/rpg/checkbox-golden-on.png",
  "src/assets/rpg/checkbox-off.png",
  "src/assets/rpg/checkbox-on.png",
  "src/assets/rpg/hr-golden.png",
  "src/assets/rpg/hr.png",
  "src/assets/rpg/progress-bar-left.png",
  "src/assets/rpg/progress-bar-right.png",
  "src/assets/rpg/progress-bar-track.png",
  "src/assets/rpg/progress-blue.png",
  "src/assets/rpg/progress-green.png",
  "src/assets/rpg/progress-red.png",
  "src/assets/rpg/progress.png",
  "src/assets/rpg/radio-golden-off.png",
  "src/assets/rpg/radio-golden-on.png",
  "src/assets/rpg/radio-off.png",
  "src/assets/rpg/radio-on.png",
  "src/assets/rpg/scrollbar-button.png",
  "src/assets/rpg/scrollbar-thumb.png",
  "src/assets/rpg/scrollbar-track.png",
  "src/assets/rpg/select-background-image.png",
  "src/assets/rpg/select-border-image.png",
  "src/assets/rpg/slider-left-golden.png",
  "src/assets/rpg/slider-left.png",
  "src/assets/rpg/slider-right-golden.png",
  "src/assets/rpg/slider-right.png",
  "src/assets/rpg/slider-thumb-golden.png",
  "src/assets/rpg/slider-thumb.png",
  "src/assets/rpg/slider-track-golden.png",
  "src/assets/rpg/slider-track.png",
  "src/assets/video/yugi.mp4",
];

document.addEventListener("DOMContentLoaded", () => {
  wireUI();
  loadData();
});
