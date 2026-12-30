let images = [];
let thumbs = [];
const mainImage = document.querySelector(".current-image");
const thumbnails = document.querySelector(".thumbnails");
const cache = new Map(); //src -> Promise, keeps the image objects alive
const SLOTS = 10; // visible thumbnails
const HALF = 4; // slots to the left of the current one
let thumbCenter = null; // which image the strip was last centered on
let current = 0;
let showToken = 0;
let fileNames = [];
let info = new Map();
const dateEl = document.querySelector(".photo-date");
const locationEl = document.querySelector(".photo-location");
const infoBox = document.querySelector(".photo-info");

// for "unplug" dragging
const wordmark = document.querySelector(".wordmark");
let dx = 0;
let dy = 0;
let drag = null;
let wasDragged = false;

function mod(i, n) {
  return ((i % n) + n) % n;
}

function assetUrl(folder, name) {
  return new URL(`${folder}/${encodeURIComponent(name)}`, document.baseURI)
    .href;
}

function preload(src) {
  if (!cache.has(src)) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    // decode() resolves once the image is fully downloaded AND decoded
    cache.set(
      src,
      img
        .decode()
        .then(() => img)
        .catch(() => img),
    );
  }
  return cache.get(src);
}

function renderThumbs() {
  const n = images.length;
  const track = document.createElement("div");
  track.className = "thumb-track";

  const makeThumb = (imageIndex) => {
    const button = document.createElement("button");
    button.className = "thumbnail";
    button.type = "button";
    button.setAttribute("aria-label", `Show image ${imageIndex + 1}`);
    button.setAttribute(
      "aria-current",
      imageIndex === current ? "true" : "false",
    );
    button.addEventListener("click", () => showImage(imageIndex));

    const image = document.createElement("img");
    image.src = thumbs[imageIndex];
    image.alt = "";
    button.append(image);
    return button;
  };

  function placeInfo() {
    const { offsetLeft, offsetTop, offsetWidth: w, offsetHeight: h } = mainImage;
    const nw = mainImage.naturalWidth;
    const nh = mainImage.naturalHeight;
    if (!nw) return;

    // size of the visible photo once zoomed (1.04 matches your focus scale)
    const fit = Math.min(w / nw, h / nh) * 1.04;
    const pw = nw * fit;
    const ph = nh * fit;

    infoBox.style.left = `${offsetLeft + w / 2 - pw / 2}px`;
    infoBox.style.width = `${pw}px`;
    infoBox.style.top = `${offsetTop + h / 2 + ph / 2 + 12}px`; // 12px gap under the photo
  }

  mainImage.addEventListener("load", placeInfo);
  window.addEventListener("resize", placeInfo);

  // Few images: nothing to loop, so just show them all
  if (n <= SLOTS) {
    for (let i = 0; i < n; i++) track.append(makeThumb(i));
    thumbnails.replaceChildren(track);
    return;
  }

  // One extra thumbnail on each side, so there is something to slide in
  for (let o = -HALF - 1; o <= SLOTS - HALF; o++) {
    track.append(makeThumb(mod(current + o, n)));
  }

  const rest = "translateX(-10%)"; // hides the left extra thumb (one slot = 10%)
  track.style.transform = rest;
  thumbnails.replaceChildren(track);

  // Shortest way around the loop from the previous position
  let delta = 0;
  if (thumbCenter !== null) {
    delta = current - thumbCenter;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    delta = Math.sign(delta); // jumps still slide one slot
  }
  thumbCenter = current;

  if (delta !== 0) {
    track.animate(
      [{ transform: `translateX(${-10 + delta * 10}%)` }, { transform: rest }],
      { duration: 300, easing: "ease" },
    );
  }
}

async function loadInfo() {
  try {
    const response = await fetch("data/info.json");
    if (!response.ok) throw new Error(`data/info.json returned ${response.status}`);
    const list = await response.json();
    info = new Map(list.map((entry) => [entry.photo, entry]));
  } catch (error) {
    console.error("Could not load photo info.", error);
  }
}

function renderInfo() {
  const entry = info.get(fileNames[current]);
  if (!entry) {
    dateEl.textContent = "";
    locationEl.textContent = "";
    return;
  }
  const date = new Date(`${entry.date}T00:00:00`);
  dateEl.textContent = isNaN(date)
    ? entry.date
    : date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  locationEl.textContent = entry.location || "";
}

async function showImage(index) {
  if (images.length === 0) return;
  current = (index + images.length) % images.length;
  const token = ++showToken;
  const src = images[current];

  renderThumbs(); // moved up: the slide starts on click

  await preload(src);
  if (token !== showToken) return;

  mainImage.src = src;
  mainImage.alt = `Image ${current + 1} of ${images.length}`;
  renderInfo();

  for (const d of [1, 2, 3, -1, -2]) {
    preload(images[(current + d + images.length) % images.length]);
  }
}

async function loadImages() {
  try {
    const response = await fetch("data/images.json");
    if (!response.ok)
      throw new Error(`data/images.json returned ${response.status}`);

    const names = await response.json();

    // use the visitor's saved order, if they have one
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem("photoOrder")) || [];
    } catch {}
    const rank = (name) => {
      const i = saved.indexOf(name);
      return i === -1 ? saved.length : i; // new photos go at the end
    };
    names.sort((a, b) => rank(a) - rank(b));

    fileNames = names;
    images = names.map((name) => assetUrl("images", name));
    thumbs = names.map((name) => assetUrl("images/thumbs", name));
    thumbKeep = thumbs.map((src) => {
      const image = new Image();
      image.src = src;
      return image;
    });

    await loadInfo();
    showImage(0);
  } catch (error) {
    console.error("Could not load images.", error);
  }
}

document
  .querySelector(".previous")
  .addEventListener("click", () => showImage(current - 1));
document
  .querySelector(".next")
  .addEventListener("click", () => showImage(current + 1));
const slideshow = document.querySelector(".slideshow");

function toggleFocus() {
  const focused = slideshow.classList.toggle("is-focused");
  mainImage.setAttribute("aria-pressed", String(focused));
  mainImage.setAttribute("aria-label", focused ? "Exit focus" : "Focus image");
}

mainImage.addEventListener("click", toggleFocus);
mainImage.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    toggleFocus();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && slideshow.classList.contains("is-focused")) {
    slideshow.classList.remove("is-focused");
    mainImage.setAttribute("aria-pressed", "false");
    mainImage.setAttribute("aria-label", "Focus image");
  }
  if (event.key === "ArrowLeft") showImage(current - 1);
  if (event.key === "ArrowRight") showImage(current + 1);
});

loadImages();

wordmark.addEventListener("pointerdown", (event) => {
  wasDragged = false;
  drag = { x: event.clientX, y: event.clientY, baseX: dx, baseY: dy };
  document.documentElement.classList.add("is-dragging");
  window.getSelection().removeAllRanges(); // clears anything already highlighted
  wordmark.setPointerCapture(event.pointerId); // keeps events coming even if the pointer leaves the text
});

wordmark.addEventListener("pointermove", (event) => {
  if (!drag) return;
  const moveX = event.clientX - drag.x;
  const moveY = event.clientY - drag.y;
  if (!wasDragged && Math.hypot(moveX, moveY) < 4) return; // tiny wobble still counts as a click
  wasDragged = true;
  wordmark.classList.add("dragging");
  dx = drag.baseX + moveX;
  dy = drag.baseY + moveY;
  wordmark.style.setProperty("--dx", `${dx}px`);
  wordmark.style.setProperty("--dy", `${dy}px`);
});

function endDrag() {
  drag = null;
  document.documentElement.classList.remove("is-dragging");
  wordmark.classList.remove("dragging");
}
wordmark.addEventListener("pointerup", endDrag);
wordmark.addEventListener("pointercancel", endDrag);

// If it was a drag, don't follow the link
wordmark.addEventListener("click", (event) => {
  if (wasDragged) event.preventDefault();
  wasDragged = false;
});
