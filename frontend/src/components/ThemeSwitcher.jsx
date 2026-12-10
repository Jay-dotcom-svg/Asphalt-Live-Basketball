import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Monitor, Sun, Moon } from "lucide-react";

const MODES = [
  { key: "system", label: "System", Icon: Monitor },
  { key: "light", label: "Light", Icon: Sun },
  { key: "dark", label: "Dark", Icon: Moon },
];

export default function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const current = mounted ? theme || "system" : "system";

  return (
    <div
      role="group"
      aria-label="Theme mode"
      data-testid="theme-switcher"
      className="inline-flex items-center rounded-lg border border-border bg-secondary p-0.5"
    >
      {MODES.map(({ key, label, Icon }) => {
        const active = current === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setTheme(key)}
            title={`${label} theme`}
            aria-label={`${label} theme`}
            aria-pressed={active}
            data-testid={`theme-option-${key}`}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
              active
                ? "bg-[#FF5E1E] text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
