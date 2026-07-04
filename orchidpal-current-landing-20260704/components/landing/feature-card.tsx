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
    <div className="cipher-card group flex items-start gap-cipher-5 p-cipher-7 transition-[transform,box-shadow] duration-[650ms] ease-[cubic-bezier(0.625,0.05,0,1)] hover:-translate-y-0.5">
      <div className="rounded-cipher cipher-shadow-sm bg-cipher-5 p-cipher-4 transition-transform duration-[650ms] ease-[cubic-bezier(0.625,0.05,0,1)] group-hover:scale-105">
        {React.cloneElement(icon, { size: 28 })}
      </div>
      <div>
        <h3 className="mb-cipher-3 text-cipher-sm leading-cipher-base text-cipher-1 transition-colors duration-150 group-hover:text-cipher-2">
          {title}
        </h3>
        <p className="text-cipher-sm leading-cipher-relaxed text-cipher-2">{desc}</p>
      </div>
    </div>
  );
}
