import React from "react";

type HeadingLevel = "h1" | "h2" | "h3";

type HeadingProps = {
  level?: HeadingLevel;
  children: React.ReactNode;
  className?: string;
};

export default function Heading({
  level = "h1",
  children,
  className = "",
}: HeadingProps) {
  const baseStyles = "font-semibold tracking-tight text-[#ededed]";

  const styles = {
    h1: "text-5xl md:text-7xl leading-tight",
    h2: "text-3xl md:text-5xl leading-snug",
    h3: "text-xl md:text-2xl leading-snug",
  };

  const Tag = level;

  return (
    <Tag className={`${baseStyles} ${styles[level]} ${className}`}>
      {children}
    </Tag>
  );
}


