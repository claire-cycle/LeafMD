export class ImageLightbox {
  private overlay: HTMLDivElement;
  private img: HTMLImageElement;
  private caption: HTMLDivElement;

  constructor() {
    this.overlay = document.createElement("div");
    this.overlay.className = "mica-lightbox hidden";
    this.overlay.setAttribute("role", "dialog");
    this.overlay.setAttribute("aria-modal", "true");

    this.img = document.createElement("img");
    this.img.className = "mica-lightbox-img";

    this.caption = document.createElement("div");
    this.caption.className = "mica-lightbox-caption";

    this.overlay.appendChild(this.img);
    this.overlay.appendChild(this.caption);
    document.body.appendChild(this.overlay);

    this.overlay.addEventListener("click", () => this.close());
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.overlay.classList.contains("hidden")) {
        this.close();
      }
    });
  }

  open(src: string, alt: string): void {
    this.img.src = src;
    this.img.alt = alt;
    this.caption.textContent = alt || "";
    this.caption.style.display = alt ? "block" : "none";
    this.overlay.classList.remove("hidden");
  }

  close(): void {
    this.overlay.classList.add("hidden");
    this.img.removeAttribute("src");
  }
}
