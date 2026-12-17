export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site bg-night">
      {/* Hide intro targets before first paint; the hero intro reveals them (failsafe after 4s). */}
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){var d=document.documentElement;if(!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('intro');setTimeout(function(){d.classList.remove('intro')},4000)}})();`,
        }}
      />
      {children}
    </div>
  );
}
