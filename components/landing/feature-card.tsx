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
    <div className="botanic-card group flex items-start gap-6 p-8 transition-all hover:border-orchid-main/50 hover:shadow-lg">
      <div className="rounded-2xl bg-paper-dark p-4 transition-transform duration-300 group-hover:scale-110">
        {React.cloneElement(icon, { size: 32 })}
      </div>
      <div>
        <h3 className="mb-3 text-xl font-bold text-ink transition-colors group-hover:text-orchid-deep">
          {title}
        </h3>
        <p className="text-base leading-relaxed font-medium text-ink-light">
          {desc}
        </p>
      </div>
    </div>
  );
}
