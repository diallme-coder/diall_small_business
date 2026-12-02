/** The homepage video chosen under Website appearance. It plays from /api/appearance/video, which serves only the published choice. */
export function HomeVideo() {
  return (
    <section aria-label="Video" className="px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-4xl overflow-hidden rounded-3xl shadow-xl ring-1 ring-navy/10">
        <video
          src="/api/appearance/video"
          className="block h-auto w-full bg-navy-dark"
          autoPlay
          muted
          loop
          playsInline
          controls
          preload="metadata"
          aria-label="Website video"
        >
          Your browser cannot play this video.
        </video>
      </div>
    </section>
  );
}
