type ButtonProps = {
  variant?: "primary" | "secondary" | "outline" | "ghost";
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

export default function Button({
  variant = "primary",
  children,
  className = "",
  ...props
}: ButtonProps) {
  const base =
    "px-6 py-3 rounded-xl font-medium transition flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed";

  const variants = {
    primary: "btn-brand-primary",
    secondary: "border border-white/10 text-white hover:bg-white/[0.05]",
    outline: "btn-brand-outline",
    ghost: "btn-brand-ghost",
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}


