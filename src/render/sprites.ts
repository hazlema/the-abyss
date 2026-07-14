export class SpriteBank {
  private imgs = new Map<string, HTMLImageElement>();

  load(manifest: Record<string, string>): Promise<void> {
    const jobs = Object.entries(manifest).map(
      ([name, url]) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => { this.imgs.set(name, img); resolve(); };
          img.onerror = () => resolve(); // missing sprite = fallback to blob
          img.src = url;
        }),
    );
    return Promise.all(jobs).then(() => undefined);
  }

  get(name: string): HTMLImageElement | null {
    return this.imgs.get(name) ?? null;
  }
}
