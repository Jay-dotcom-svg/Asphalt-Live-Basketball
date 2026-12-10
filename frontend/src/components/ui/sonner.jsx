import { Toaster as Sonner } from "sonner";
import { useTheme } from "next-themes";

const Toaster = ({ ...props }) => {
  const { resolvedTheme = "dark" } = useTheme();
  return (
    <Sonner
      theme={resolvedTheme}
      toastOptions={{
        classNames: {
          toast: "border border-border bg-card text-card-foreground shadow-xl",
          description: "text-muted-foreground",
          actionButton: "bg-[#FF5E1E] text-white",
          cancelButton: "bg-secondary text-secondary-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
