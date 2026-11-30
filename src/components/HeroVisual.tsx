import shieldImage from "@/assets/shield.png";

export function HeroVisual() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-lg">
      <div className="absolute inset-[12%] rounded-full border border-border" />
      <div className="absolute inset-[24%] rounded-full border border-border" />

      <img
        src={shieldImage}
        alt=""
        width={1024}
        height={1024}
        className="relative size-full object-contain opacity-95 mix-blend-lighten"
      />

    </div>
  );
}
