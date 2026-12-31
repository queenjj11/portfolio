/** A note in latent ink. It is only visible where the white light falls. */
export function Latent({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p data-latent className={`latent font-display text-[clamp(1.3rem,2.4vw,2.3rem)] leading-[1.05] font-semibold ${className}`}>
      {children}
    </p>
  );
}
