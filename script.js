let images = [];
let thumbs = [];
const mainImage = document.querySelector(".current-image");
const thumbnails = document.querySelector(".thumbnails");
const cache = new Map();    //src -> Promise, keeps the image objects alive
let current = 0;
let showToken = 0;

function assetUrl(folder, name) {
  return new URL(`${folder}/${encodeURIComponent(name)}`, document.baseURI).href;
}

function preload(src) {
  if (!cache.has(src)) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    // decode() resolves once the image is fully downloaded AND decoded
    cache.set(src, img.decode().then(() => img).catch(() => img));
  }
  return cache.get(src);
}

function renderThumbs() {
  const firstVisible = Math.max(0, Math.min(current - 4, images.length - 10));
  thumbnails.replaceChildren();

  thumbs.slice(firstVisible, firstVisible + 10).forEach((src, offset) => {
    const imageIndex = firstVisible + offset;
    const button = document.createElement("button");
    button.className = "thumbnail";
    button.type = "button";
    button.setAttribute("aria-label", `Show image ${imageIndex + 1}`);
    button.setAttribute("aria-current", imageIndex === current ? "true" : "false");
    button.addEventListener("click", () => showImage(imageIndex));

    const image = document.createElement("img");
    image.src = src;
    image.alt = "";
    button.append(image);
    thumbnails.append(button);
  });
}

async function showImage(index) {
  if (images.length === 0) return;
  current = (index + images.length) % images.length;
  const token = ++showToken;
  const src = images[current];

  await preload(src);                 // old image stays on screen until the new one is ready
  if (token !== showToken) return;    // you clicked again while waiting, so skip this one

  mainImage.src = src;
  mainImage.alt = `Image ${current + 1} of ${images.length}`;
  renderThumbs();

  // warm up the next and previous few images
  for (const d of [1, 2, 3, -1, -2]) {
    preload(images[(current + d + images.length) % images.length]);
  }
}

async function loadImages() {
  try {
    const response = await fetch("images.json");
    if (!response.ok) throw new Error(`images.json returned ${response.status}`);

    const names = await response.json();
    images = names.map((name) => assetUrl("images", name));
    thumbs = names.map((name) => assetUrl("images/thumbs", name));
    thumbs.forEach((src) => {
      const image = new Image();
      image.src = src;
    });

    showImage(0);
  } catch (error) {
    console.error("Could not load images.", error);
  }
}

document.querySelector(".previous").addEventListener("click", () => showImage(current - 1));
document.querySelector(".next").addEventListener("click", () => showImage(current + 1));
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
