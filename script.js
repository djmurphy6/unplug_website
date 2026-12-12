let images = [];
const mainImage = document.querySelector(".current-image");
const thumbnails = document.querySelector(".thumbnails");
let current = 0;

function showImage(index) {
  if (images.length === 0) return;
  current = (index + images.length) % images.length;
  mainImage.src = images[current];
  mainImage.alt = `Image ${current + 1} of ${images.length}`;

  const firstVisible = Math.max(
    0,
    Math.min(current - 4, images.length - 10),
  );
  thumbnails.replaceChildren();

  images.slice(firstVisible, firstVisible + 10).forEach((src, offset) => {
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
    image.loading = "lazy";
    button.append(image);
    thumbnails.append(button);
  });
}

async function loadImages() {
  try {
    const response = await fetch("images/");
    if (!response.ok) throw new Error(`Image folder returned ${response.status}`);

    const directory = new URL("images/", document.baseURI);
    const listing = new DOMParser().parseFromString(await response.text(), "text/html");
    images = [...listing.querySelectorAll("a[href]")]
      .map((link) => new URL(link.getAttribute("href"), response.url))
      .filter((url) => {
        const parts = url.pathname.split("/").filter(Boolean);
        const directoryParts = directory.pathname.split("/").filter(Boolean);
        return url.origin === directory.origin
          && url.pathname.startsWith(directory.pathname)
          && parts.length === directoryParts.length + 1
          && /\.(avif|gif|jpe?g|png|webp)$/i.test(url.pathname);
      })
      .sort((a, b) => a.pathname.localeCompare(b.pathname, undefined, { numeric: true, sensitivity: "base" }))
      .map((url) => url.href);

    showImage(0);
  } catch (error) {
    console.error("Could not load images from the images folder.", error);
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
