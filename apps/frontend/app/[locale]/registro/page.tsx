import RegisterForm from "@/components/auth/RegisterForm";

export default function RegisterPage() {
  return (
    <main
      className="
      min-h-[calc(100vh-3.5rem)]
      flex
      flex-col
      items-center
      justify-center
      bg-zinc-950
      text-white
      "
    >
      <RegisterForm />
    </main>
  );
}