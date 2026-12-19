import React from "react";

type TextVariant = "base" | "sm" | "lg" | "muted";

type TextProps = {
  variant?: TextVariant;
  children: React.ReactNode;
  className?: string;
};

export default function Text({
  variant = "base",
  children,
  className = "",
}: TextProps) {
  const baseStyles = "text-[#ededed] leading-relaxed";

  const variants = {
    base: "text-base md:text-lg text-gray-300",
    lg: "text-lg md:text-xl text-gray-300",
    sm: "text-sm text-gray-400",
    muted: "text-sm text-gray-500",
  };

  return (
    <p className={`${baseStyles} ${variants[variant]} ${className}`}>
      {children}
    </p>
  );
}


