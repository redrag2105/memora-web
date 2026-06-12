import React from "react";

interface IconProps {
  size?: number;
  className?: string;
}

interface FeatureCardProps {
  icon: React.ReactElement<IconProps>;
  title: string;
  desc: string;
}

export function FeatureCard({ icon, title, desc }: FeatureCardProps) {
  return (
    <div className="botanic-card group flex items-start gap-6 p-8 transition-all hover:border-bioring-gold/30 hover:shadow-lg">
      <div className="rounded-2xl bg-bioring-ivory-dark p-4 transition-transform duration-300 group-hover:scale-110">
        {React.cloneElement(icon, { size: 32 })}
      </div>
      <div>
        <h3 className="mb-3 text-xl font-bold text-bioring-ink transition-colors group-hover:text-bioring-gold-deep">
          {title}
        </h3>
        <p className="text-base leading-relaxed font-medium text-bioring-muted">
          {desc}
        </p>
      </div>
    </div>
  );
}
