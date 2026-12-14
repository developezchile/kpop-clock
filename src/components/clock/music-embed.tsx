const EMBED_URL = "https://outbreak.cl/embed/oculto/bFCZkkZE7qIUQktvhlyOkAoc";

export function MusicEmbed() {
  return (
    <iframe
      src={EMBED_URL}
      title="Música"
      allow="autoplay"
      loading="lazy"
      className="h-[420px] max-h-full w-full max-w-[560px] rounded-xl border-0"
    />
  );
}
