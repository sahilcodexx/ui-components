"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ClockPlus,
  Code2,
  GitFork,
  Paperclip,
  Plus,
  Search,
  Workflow,
  X,
} from "lucide-react";

export type AgentMode = "agent" | "research" | "code" | "workflow";

interface ModeOption {
  id: AgentMode;
  label: string;
  description: string;
}

const MODES: ModeOption[] = [
  { id: "agent", label: "Agent", description: "Autonomous multi-step task runner" },
  { id: "research", label: "Research", description: "Search, verify, and synthesize sources" },
  { id: "code", label: "Coder", description: "Plan, write, and review code" },
  { id: "workflow", label: "Workflow", description: "Chain triggers, tools, and actions" },
];

const DEFAULT_SUGGESTIONS = [
  "Build a sales agent that qualifies leads and books meetings",
  "Create a support agent that triages tickets and drafts replies",
  "Automate weekly research summaries from competitor updates",
];

// Single synchronized physics curve shared across shell, colors, and button morphs (no delays)
const MORPH_SPRING = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
  mass: 0.88,
};

const SURFACE_TRANSITION = {
  duration: 0.48,
  ease: [0.22, 1, 0.36, 1] as const,
};

function RobotIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M10 3.2V5.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="10" cy="2.6" r="1" fill="currentColor" />
      <rect x="2" y="8.2" width="1.8" height="4" rx="0.9" fill="currentColor" />
      <rect x="16.2" y="8.2" width="1.8" height="4" rx="0.9" fill="currentColor" />
      <rect x="4" y="5.4" width="12" height="9.8" rx="3.2" fill="currentColor" />
      <circle cx="7.7" cy="10.2" r="1.25" className="fill-white dark:fill-[#141416]" />
      <circle cx="12.3" cy="10.2" r="1.25" className="fill-white dark:fill-[#141416]" />
      <rect
        x="7.2"
        y="12.8"
        width="5.6"
        height="0.95"
        rx="0.475"
        className="fill-white/70 dark:fill-[#141416]/70"
      />
    </svg>
  );
}

function GithubIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function ModeIcon({ mode, className = "size-4" }: { mode: AgentMode; className?: string }) {
  switch (mode) {
    case "agent":
      return <RobotIcon className={className} />;
    case "research":
      return <Search className={className} strokeWidth={2} />;
    case "code":
      return <Code2 className={className} strokeWidth={2} />;
    case "workflow":
      return <Workflow className={className} strokeWidth={2} />;
  }
}

export interface AgentPromptBarProps {
  placeholder?: string;
  waitingPlaceholder?: string;
  statusLabel?: string;
  suggestions?: string[];
  defaultMode?: AgentMode | null;
  onSubmit?: (payload: { prompt: string; mode: AgentMode | null; files: File[] }) => void;
  className?: string;
}

export function AgentPromptBar({
  placeholder = "Describe your idea...",
  waitingPlaceholder = "Build me an AI agent for my business.",
  statusLabel = "Agent is waiting...",
  suggestions = DEFAULT_SUGGESTIONS,
  defaultMode = "agent",
  onSubmit,
  className = "",
}: AgentPromptBarProps) {
  const [prompt, setPrompt] = useState("");
  const [submittedPrompt, setSubmittedPrompt] = useState("");
  const [mode, setMode] = useState<AgentMode | null>(defaultMode);
  const [stage, setStage] = useState<"idle" | "waiting">("idle");
  const [menuOpen, setMenuOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [githubSaved, setGithubSaved] = useState(true);
  const [forked, setForked] = useState(false);
  const [ultra, setUltra] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isWaiting = stage === "waiting";
  const activeMode = mode ? MODES.find((m) => m.id === mode) ?? null : null;

  // Auto-resize textarea without shifting the page layout
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 64), 180)}px`;
  }, [prompt, submittedPrompt, isWaiting]);

  // Close menu on outside click; Escape closes menu first, then returns to idle
  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menuOpen) {
        setMenuOpen(false);
      } else if (isWaiting) {
        setStage("idle");
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen, isWaiting]);

  function handleSubmit() {
    const value = prompt.trim() || waitingPlaceholder;
    onSubmit?.({ prompt: value, mode, files });
    setSubmittedPrompt(value);
    setMenuOpen(false);
    setStage("waiting");

    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(value.length, value.length);
    });
  }

  function handleReset() {
    setStage("idle");
    setPrompt(submittedPrompt === waitingPlaceholder ? "" : submittedPrompt);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }

  function handleSelectSuggestion(text: string) {
    setPrompt(text);
    setMenuOpen(false);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(text.length, text.length);
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length > 0) {
      setFiles((prev) => [...prev, ...picked]);
    }
    e.target.value = "";
    setMenuOpen(false);
  }

  return (
    <MotionConfig reducedMotion="user">
      {/* Anchor container: suggestion tray is absolutely positioned below so the prompt bar NEVER jumps vertically */}
      <div className={`relative w-full max-w-[760px] ${className}`}>
        {/* Hidden file picker */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Outer translucent double-border shell: 28px radius - 6px padding = 22px inner card radius */}
        <motion.div
          layout
          transition={MORPH_SPRING}
          className="relative z-10 w-full rounded-[28px] p-[6px] backdrop-blur-xl"
          style={{
            borderRadius: 28,
          }}
        >
          {/* Base idle frosted shell (white in light mode, elevated graphite bezel in dark mode) */}
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{ opacity: isWaiting ? 0 : 1 }}
            transition={SURFACE_TRANSITION}
            className="pointer-events-none absolute inset-0 rounded-[28px] bg-white/60 shadow-[0_10px_28px_rgba(15,23,42,0.08),0_0_0_1px_rgba(255,255,255,0.78)] dark:bg-[#2a2a2e]/75 dark:shadow-[0_12px_32px_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,255,255,0.14),inset_0_1px_0_rgba(255,255,255,0.16)]"
          />

          {/* Waiting frosted shell (sky blue in light mode, brushed pewter bezel in dark mode) */}
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{ opacity: isWaiting ? 1 : 0 }}
            transition={SURFACE_TRANSITION}
            className="pointer-events-none absolute inset-0 rounded-[28px] bg-gradient-to-b from-[#d2e6fb]/92 via-[#b6d7f8]/84 to-[#9cc7f5]/78 shadow-[0_18px_48px_rgba(29,78,216,0.18),0_0_0_1px_rgba(255,255,255,0.75),inset_0_1px_0_rgba(255,255,255,0.88)] dark:bg-none dark:bg-[#2c2d32] dark:shadow-[0_26px_68px_rgba(0,0,0,0.76),0_0_0_1px_rgba(255,255,255,0.16),inset_0_1px_0_rgba(255,255,255,0.16)]"
          />

          {/* Status header inside frosted frame (grid-rows reveal avoids height jitter) */}
          <motion.div
            initial={false}
            animate={{
              gridTemplateRows: isWaiting ? "1fr" : "0fr",
              opacity: isWaiting ? 1 : 0,
            }}
            transition={MORPH_SPRING}
            className="relative z-10 grid"
            style={{ pointerEvents: isWaiting ? "auto" : "none" }}
          >
            <div className="overflow-hidden">
              <motion.div
                initial={false}
                animate={{
                  y: isWaiting ? 0 : -6,
                  scale: isWaiting ? 1 : 0.985,
                }}
                transition={MORPH_SPRING}
                className="flex items-center justify-between px-3.5 pb-2.5 pt-2"
              >
                <div className="flex items-center gap-2.5">
                  <span className="relative flex size-3.5 items-center justify-center">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#3b82f6]/45 dark:bg-zinc-400/30" />
                    <span className="relative inline-flex size-3 rounded-full border-[2.5px] border-[#2563eb] dark:border-zinc-300" />
                  </span>
                  <span className="text-[14px] font-medium tracking-[-0.015em] text-[#1d63c6] dark:text-zinc-200">
                    {statusLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  tabIndex={isWaiting ? 0 : -1}
                  aria-label="Back to prompt input"
                  className="grid size-6 cursor-pointer place-items-center rounded-full text-[#1d63c6]/70 transition hover:bg-white/50 hover:text-[#1d4ed8] dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-100"
                >
                  <X className="size-3.5" strokeWidth={2} />
                </button>
              </motion.div>
            </div>
          </motion.div>

          {/* Inner card: 22px radius (outer 28px - 6px shell padding) */}
          <motion.div
            layout
            transition={MORPH_SPRING}
            className="relative z-10 w-full rounded-[22px] px-5 pb-4 pt-5"
          >
            {/* Idle card surface (white in light mode, elevated matte graphite in dark mode) */}
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{ opacity: isWaiting ? 0 : 1 }}
              transition={SURFACE_TRANSITION}
              className="pointer-events-none absolute inset-0 rounded-[22px] border border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/[0.1] dark:bg-[#1c1c1f] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
            />

            {/* Waiting recessed charcoal card surface */}
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{ opacity: isWaiting ? 1 : 0 }}
              transition={SURFACE_TRANSITION}
              className="pointer-events-none absolute inset-0 rounded-[22px] border border-white/[0.08] bg-[#101012] shadow-[0_10px_28px_rgba(0,0,0,0.3)] dark:border-white/[0.1] dark:bg-[#141417] dark:shadow-[0_8px_24px_rgba(0,0,0,0.36)]"
            />

            <div className="relative z-10">
              {/* Attached files */}
              <AnimatePresence initial={false}>
                {files.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                    animate={{ opacity: 1, height: "auto", marginBottom: 10 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                    transition={MORPH_SPRING}
                    className="flex flex-wrap gap-1.5 overflow-hidden"
                  >
                    {files.map((file, idx) => (
                      <span
                        key={`${file.name}-${idx}`}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-300 ${
                          isWaiting
                            ? "border-white/10 bg-white/[0.07] text-zinc-200"
                            : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200"
                        }`}
                      >
                        <Paperclip className="size-3 text-zinc-400" />
                        <span className="max-w-[160px] truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove ${file.name}`}
                          className={`grid size-4 place-items-center rounded-full text-zinc-400 transition ${
                            isWaiting
                              ? "hover:bg-white/15 hover:text-white"
                              : "hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-white/15 dark:hover:text-white"
                          }`}
                        >
                          <X className="size-2.5" />
                        </button>
                      </span>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Prompt textarea */}
              <textarea
                ref={textareaRef}
                value={isWaiting ? submittedPrompt : prompt}
                onChange={(e) =>
                  isWaiting ? setSubmittedPrompt(e.target.value) : setPrompt(e.target.value)
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !isWaiting) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                rows={2}
                placeholder={isWaiting ? waitingPlaceholder : placeholder}
                aria-label="Prompt input"
                className={`min-h-[64px] w-full resize-none bg-transparent text-[15.5px] leading-[1.55] tracking-[-0.01em] transition-colors duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none ${
                  isWaiting
                    ? "text-zinc-100 caret-[#5eead4] placeholder:text-zinc-500"
                    : "text-zinc-900 placeholder:text-zinc-500/85 dark:text-zinc-100 dark:placeholder:text-zinc-400"
                }`}
              />

              {/* Bottom toolbar with synchronized Motion layoutId morphs & zero-delay color transitions */}
              <LayoutGroup id="prompt-toolbar">
              <div className="mt-3 flex min-h-[40px] items-center justify-between gap-2">
                <div className="relative flex min-w-0 flex-1 items-center gap-2" ref={menuRef}>
                  {/* Morph 1: circular "+" -> circular paperclip (with synchronized Motion color layers) */}
                  <motion.button
                    layout
                    transition={MORPH_SPRING}
                    type="button"
                    onClick={() =>
                      isWaiting ? fileInputRef.current?.click() : setMenuOpen((prev) => !prev)
                    }
                    aria-label={isWaiting ? "Attach file" : "Add attachment or choose mode"}
                    aria-expanded={!isWaiting ? menuOpen : undefined}
                    whileTap={{ scale: 0.92 }}
                    animate={{
                      width: isWaiting ? 40 : 36,
                      height: isWaiting ? 40 : 36,
                    }}
                    className="relative grid shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full"
                  >
                    <motion.span
                      aria-hidden="true"
                      initial={false}
                      animate={{ opacity: isWaiting ? 0 : 1 }}
                      transition={SURFACE_TRANSITION}
                      className="pointer-events-none absolute inset-0 rounded-full border border-zinc-200/90 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/[0.14] dark:bg-[#27272b]"
                    />
                    <motion.span
                      aria-hidden="true"
                      initial={false}
                      animate={{ opacity: isWaiting ? 1 : 0 }}
                      transition={SURFACE_TRANSITION}
                      className="pointer-events-none absolute inset-0 rounded-full border border-white/[0.1] bg-[#232327]"
                    />
                    <AnimatePresence mode="popLayout" initial={false}>
                      {isWaiting ? (
                        <motion.span
                          key="clip-icon"
                          initial={{ opacity: 0, rotate: -30, scale: 0.65 }}
                          animate={{ opacity: 1, rotate: 0, scale: 1 }}
                          exit={{ opacity: 0, rotate: 30, scale: 0.65 }}
                          transition={MORPH_SPRING}
                          className="relative z-10 grid place-items-center text-zinc-200"
                        >
                          <Paperclip className="size-[17px]" strokeWidth={1.85} />
                        </motion.span>
                      ) : (
                        <motion.span
                          key="plus-icon"
                          initial={{ opacity: 0, rotate: 30, scale: 0.65 }}
                          animate={{ opacity: 1, rotate: menuOpen ? 45 : 0, scale: 1 }}
                          exit={{ opacity: 0, rotate: -30, scale: 0.65 }}
                          transition={MORPH_SPRING}
                          className="relative z-10 grid place-items-center text-zinc-700 dark:text-zinc-300"
                        >
                          <Plus className="size-[17px]" strokeWidth={1.8} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>

                  {/* Morph 2: "Agent ×" chip -> "Save to Github" pill */}
                  {(isWaiting || activeMode) && (
                    <motion.div
                      layout
                      transition={MORPH_SPRING}
                      animate={{ height: isWaiting ? 40 : 36 }}
                      className="relative inline-flex shrink-0 items-center overflow-hidden rounded-full"
                    >
                      <motion.span
                        aria-hidden="true"
                        initial={false}
                        animate={{ opacity: isWaiting ? 0 : 1 }}
                        transition={SURFACE_TRANSITION}
                        className="pointer-events-none absolute inset-0 rounded-full border border-zinc-200/90 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/[0.14] dark:bg-[#27272b]"
                      />
                      <motion.span
                        aria-hidden="true"
                        initial={false}
                        animate={{ opacity: isWaiting ? 1 : 0 }}
                        transition={SURFACE_TRANSITION}
                        className="pointer-events-none absolute inset-0 rounded-full border border-white/[0.1] bg-[#232327]"
                      />
                      <AnimatePresence mode="popLayout" initial={false}>
                        {isWaiting ? (
                          <motion.button
                            key="github-pill-content"
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() => setGithubSaved((prev) => !prev)}
                            initial={{ opacity: 0, y: 6, filter: "blur(2px)" }}
                            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                            exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
                            transition={SURFACE_TRANSITION}
                            className="relative z-10 inline-flex h-full cursor-pointer items-center gap-2.5 whitespace-nowrap px-4 text-[13.5px] font-medium text-zinc-100"
                          >
                            <span className="relative grid size-[18px] shrink-0 place-items-center">
                              <GithubIcon className="size-[18px] text-white" />
                              <motion.span
                                initial={false}
                                animate={{
                                  backgroundColor: githubSaved ? "#22c55e" : "#71717a",
                                }}
                                transition={SURFACE_TRANSITION}
                                className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-2 ring-[#1d1d21]"
                              />
                            </span>
                            <span>{githubSaved ? "Save to Github" : "Connect Github"}</span>
                          </motion.button>
                        ) : (
                          activeMode && (
                            <motion.div
                              key={`mode-pill-${activeMode.id}`}
                              initial={{ opacity: 0, y: -6, filter: "blur(2px)" }}
                              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                              exit={{ opacity: 0, y: 6, filter: "blur(2px)" }}
                              transition={SURFACE_TRANSITION}
                              className="relative z-10 inline-flex h-full items-center gap-2 whitespace-nowrap pl-2.5 pr-2 text-[13.5px] font-medium text-zinc-800 dark:text-zinc-100"
                            >
                              <ModeIcon
                                mode={activeMode.id}
                                className="size-[17px] shrink-0 text-zinc-700 dark:text-zinc-200"
                              />
                              <span className="leading-none tracking-[-0.01em]">
                                {activeMode.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => setMode(null)}
                                aria-label={`Remove ${activeMode.label} mode`}
                                className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/15 dark:hover:text-white"
                              >
                                <X className="size-3.5" strokeWidth={1.9} />
                              </button>
                            </motion.div>
                          )
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )}

                  {/* Fork pill glides smoothly out right beside Save to Github */}
                  <AnimatePresence initial={false}>
                    {isWaiting && (
                      <motion.button
                        layout
                        key="fork-pill"
                        type="button"
                        onClick={() => setForked((prev) => !prev)}
                        whileTap={{ scale: 0.94 }}
                        initial={{ opacity: 0, x: -16, scale: 0.88 }}
                        animate={{
                          opacity: 1,
                          x: 0,
                          scale: 1,
                          backgroundColor: forked ? "#2e2e34" : "#232327",
                          borderColor: forked ? "rgba(255, 255, 255, 0.24)" : "rgba(255, 255, 255, 0.1)",
                          color: forked ? "#fafafa" : "#e4e4e7",
                        }}
                        exit={{ opacity: 0, x: -12, scale: 0.88 }}
                        transition={MORPH_SPRING}
                        className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[13.5px] font-medium"
                      >
                        <GitFork className="size-[16px]" strokeWidth={1.85} />
                        <span>{forked ? "Forked" : "Fork"}</span>
                      </motion.button>
                    )}
                  </AnimatePresence>

                  {/* Morph 3 (shared layoutId): Right-side "↑" Send pill physically glides across into "Ultra" */}
                  {isWaiting && (
                    <motion.button
                      layoutId="prompt-action-pill"
                      type="button"
                      onClick={() => setUltra((prev) => !prev)}
                      whileTap={{ scale: 0.94 }}
                      animate={{
                        backgroundColor: ultra ? "#2e2e34" : "#232327",
                        borderColor: ultra ? "rgba(255, 255, 255, 0.24)" : "rgba(255, 255, 255, 0.1)",
                        color: ultra ? "#fafafa" : "#e4e4e7",
                      }}
                      transition={MORPH_SPRING}
                      className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[13.5px] font-medium"
                    >
                      <motion.span
                        key="ultra-content"
                        initial={{ opacity: 0, filter: "blur(2px)" }}
                        animate={{ opacity: 1, filter: "blur(0px)" }}
                        transition={SURFACE_TRANSITION}
                        className="inline-flex items-center gap-2"
                      >
                        <ClockPlus className="size-[16px]" strokeWidth={1.85} />
                        <span>Ultra</span>
                      </motion.span>
                    </motion.button>
                  )}

                  {/* Popover menu in idle state: 18px radius - 6px padding = 12px item radius */}
                  <AnimatePresence>
                    {!isWaiting && menuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.97 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute bottom-[calc(100%+10px)] left-0 z-30 w-64 overflow-hidden rounded-[18px] border border-black/[0.08] bg-white/95 p-[6px] shadow-[0_16px_40px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-white/12 dark:bg-[#1a1a1d]/95 dark:shadow-[0_18px_48px_rgba(0,0,0,0.6)]"
                      >
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-left text-[13px] font-medium text-zinc-800 transition hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-white/[0.08]"
                        >
                          <span className="grid size-7 place-items-center rounded-[7px] bg-zinc-100 text-zinc-700 dark:bg-white/[0.08] dark:text-zinc-200">
                            <Paperclip className="size-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="leading-tight">Attach files</div>
                            <div className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                              PDF, images, or context docs
                            </div>
                          </div>
                        </button>

                        <div className="my-1.5 h-px bg-zinc-100 dark:bg-white/[0.08]" />

                        <div className="px-2.5 pb-1 text-[10.5px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                          Modes
                        </div>
                        {MODES.map((option) => {
                          const selected = mode === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() => {
                                setMode(option.id);
                                setMenuOpen(false);
                              }}
                              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2.5 py-1.5 text-left transition ${
                                selected
                                  ? "bg-zinc-100 text-zinc-950 dark:bg-white/[0.1] dark:text-white"
                                  : "text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                              }`}
                            >
                              <span className="grid size-7 shrink-0 place-items-center rounded-[7px] bg-zinc-100/80 text-zinc-700 dark:bg-white/[0.06] dark:text-zinc-200">
                                <ModeIcon mode={option.id} className="size-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-[13px] font-medium leading-tight">
                                  {option.label}
                                </div>
                                <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {option.description}
                                </div>
                              </div>
                              {selected && (
                                <Check className="size-3.5 shrink-0 text-zinc-700 dark:text-white" />
                              )}
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Right control: Pill send button morphs directly into the Ultra pill via shared layoutId */}
                {!isWaiting && (
                  <motion.button
                    layoutId="prompt-action-pill"
                    type="button"
                    onClick={handleSubmit}
                    aria-label="Send prompt"
                    transition={MORPH_SPRING}
                    whileTap={{ scale: 0.92 }}
                    className="inline-flex h-9 w-[50px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent bg-black text-white shadow-sm hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                  >
                    <motion.span
                      key="send-arrow"
                      initial={{ opacity: 0, filter: "blur(2px)" }}
                      animate={{ opacity: 1, filter: "blur(0px)" }}
                      transition={SURFACE_TRANSITION}
                      className="grid place-items-center"
                    >
                      <ArrowUp className="size-[17px]" strokeWidth={2.2} />
                    </motion.span>
                  </motion.button>
                )}
              </div>
              </LayoutGroup>
            </div>
          </motion.div>
        </motion.div>

        {/* Suggestions tray: sits above prompt bar shadow so top row is never dimmed/hidden */}
        <AnimatePresence initial={false}>
          {!isWaiting && suggestions.length > 0 && (
            <motion.div
              key="suggestions-tray"
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.975 }}
              transition={MORPH_SPRING}
              className="absolute inset-x-0 top-[calc(100%+8px)] z-20 mx-auto w-[calc(100%-24px)] overflow-hidden rounded-[24px] border border-black/[0.08] bg-white p-[6px] shadow-[0_12px_32px_rgba(15,23,42,0.07)] dark:border-white/[0.12] dark:bg-[#1a1a1d] dark:shadow-[0_16px_40px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.06)]"
            >
              <div className="space-y-0.5">
                {suggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleSelectSuggestion(item)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-4 rounded-[18px] px-4 py-3 text-left transition hover:bg-zinc-100/80 dark:hover:bg-white/[0.07]"
                  >
                    <span className="truncate text-[14px] font-normal tracking-[-0.01em] text-zinc-600 transition group-hover:text-zinc-950 dark:text-zinc-300 dark:group-hover:text-white">
                      {item}
                    </span>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-zinc-400 transition duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-200"
                      strokeWidth={1.75}
                    />
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default function AgentPromptBarDemo() {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-5 pb-32 pt-16 font-sans antialiased">
      {/* Soft sky-blue backdrop in light mode, clean neutral obsidian in dark mode (toggle with "d") */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_90%_70%_at_50%_18%,#b8daf5_0%,#7cb8eb_38%,#5ea3e3_62%,#8ac4f0_100%)] transition-opacity duration-500 dark:opacity-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_85%_60%_at_50%_30%,rgba(255,255,255,0.65)_0%,rgba(255,255,255,0.18)_42%,transparent_72%)] transition-opacity duration-500 dark:opacity-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 opacity-0 bg-[#0b0b0c] bg-[radial-gradient(ellipse_80%_55%_at_50%_20%,#1b1b1e_0%,#0e0e10_58%,#09090a_100%)] transition-opacity duration-500 dark:opacity-100"
      />

      <AgentPromptBar />
    </main>
  );
}
