"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

type Card = {
  hangul: string;
  english: string;
  sentence_ko: string;
  sentence_en: string;
};

type Result = "correct" | "missed";

function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="inline-flex items-center gap-2 text-sm text-zinc-600">
      <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600" />
      {label}
    </div>
  );
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function highlightWord(sentence: string, word: string) {
  if (!sentence || !word) return sentence;

  const parts = sentence.split(word);
  if (parts.length === 1) return sentence;

  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && (
            <span className="mx-0.5 rounded bg-blue-100 px-1 py-0.5 font-bold text-blue-800">
              {word}
            </span>
          )}
        </span>
      ))}
    </>
  );
}

function ProgressBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
      <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Flashcard({
  card,
  flipped,
  onFlip,
}: {
  card: Card;
  flipped: boolean;
  onFlip: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onFlip}
      className="w-full text-left [perspective:1400px] focus:outline-none cursor-pointer"
      aria-label="Flip flashcard"
    >
      <motion.div
        className="relative h-[390px] w-full rounded-3xl border border-blue-100 bg-white shadow-sm ring-1 ring-blue-50"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.45 }}
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* FRONT */}
        <div
          className="absolute inset-0 flex items-center justify-center p-8"
          style={{ backfaceVisibility: "hidden" }}
        >
          <div className="text-center">
            <div className="text-6xl font-semibold tracking-tight text-zinc-950">
              {card.hangul}
            </div>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-1.5 text-sm font-semibold text-blue-700">
              Click to flip
            </div>
          </div>
        </div>

        {/* BACK */}
        <div
          className="absolute inset-0 p-8"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          <div className="flex h-full flex-col justify-between">
            <div>
              <div className="text-sm font-semibold text-blue-700">English</div>
              <div className="mt-2 text-3xl font-semibold text-zinc-950">{card.english}</div>

              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
                  <div className="text-xs font-semibold text-blue-700">Example (KO)</div>
                  <div className="mt-1 text-lg text-zinc-900">
                    {highlightWord(card.sentence_ko, card.hangul)}
                  </div>
                </div>

                <div className="rounded-2xl border border-zinc-200 bg-white p-4">
                  <div className="text-xs font-semibold text-zinc-700">Example (EN)</div>
                  <div className="mt-1 text-base text-zinc-900">{card.sentence_en}</div>
                </div>
              </div>
            </div>

            <div className="text-sm text-zinc-500">Click to flip back</div>
          </div>
        </div>
      </motion.div>
    </button>
  );
}

export default function Page() {
  const [topic, setTopic] = useState("");
  const [cards, setCards] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [results, setResults] = useState<Record<number, Result>>({});
  const [reviewMode, setReviewMode] = useState<"all" | "missed">("all");

  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Shuffle animation trigger
  const [shufflePulse, setShufflePulse] = useState(0);

  const totalLoaded = cards.length;

  const correctCount = useMemo(
    () => Object.values(results).filter((v) => v === "correct").length,
    [results]
  );
  const missedCount = useMemo(
    () => Object.values(results).filter((v) => v === "missed").length,
    [results]
  );

  const missedIndices = useMemo(() => {
    return Object.entries(results)
      .filter(([, v]) => v === "missed")
      .map(([k]) => Number(k))
      .filter((n) => Number.isFinite(n) && n >= 0 && n < totalLoaded)
      .sort((a, b) => a - b);
  }, [results, totalLoaded]);

  const activeIndices = useMemo(() => {
    if (reviewMode === "missed") return missedIndices;
    return Array.from({ length: totalLoaded }, (_, i) => i);
  }, [reviewMode, missedIndices, totalLoaded]);

  useEffect(() => {
    if (activeIndices.length === 0) return;
    if (!activeIndices.includes(index)) {
      setIndex(activeIndices[0]);
      setFlipped(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewMode, activeIndices.join("|")]);

  const activePos = useMemo(() => {
    const pos = activeIndices.indexOf(index);
    return pos === -1 ? 0 : pos;
  }, [activeIndices, index]);

  const currentCard = useMemo(() => cards[index] ?? null, [cards, index]);

  const remainingInMode = useMemo(() => {
    if (activeIndices.length === 0) return 0;
    return Math.max(activeIndices.length - (activePos + 1), 0);
  }, [activeIndices.length, activePos]);

  const progress = useMemo(() => {
    if (activeIndices.length <= 1) return 0;
    return activePos / (activeIndices.length - 1);
  }, [activeIndices.length, activePos]);

  async function fetchBatch({ reset }: { reset: boolean }) {
    const t = topic.trim();
    if (!t) return 0;

    setError(null);
    reset ? setLoading(true) : setLoadingMore(true);

    try {
      const seen = reset ? [] : cards.map((c) => c.hangul);

      const res = await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: t, count: 10, seen }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to generate flashcards.");

      const newItems: Card[] = Array.isArray(data.items) ? data.items : [];

      setCards((prev) => (reset ? newItems : [...prev, ...newItems]));
      if (reset) {
        setIndex(0);
        setResults({});
        setReviewMode("all");
      }
      setFlipped(false);

      return newItems.length;
    } catch (e: any) {
      setError(e?.message || "Something went wrong.");
      return 0;
    } finally {
      reset ? setLoading(false) : setLoadingMore(false);
    }
  }

  async function generate10() {
    setCards([]);
    setIndex(0);
    setFlipped(false);
    await fetchBatch({ reset: true });
  }

  async function getNext10() {
    if (!topic.trim() || loading || loadingMore) return;
    await fetchBatch({ reset: false });
  }

  function prevCard() {
    if (loading || loadingMore) return;
    const pos = activeIndices.indexOf(index);
    if (pos > 0) {
      setIndex(activeIndices[pos - 1]);
      setFlipped(false);
    }
  }

  function nextCard() {
    if (loading || loadingMore) return;
    const pos = activeIndices.indexOf(index);
    if (pos !== -1 && pos + 1 < activeIndices.length) {
      setIndex(activeIndices[pos + 1]);
      setFlipped(false);
    }
    // Never fetch here
  }

  function shuffleRemaining() {
    if (cards.length === 0 || loading || loadingMore) return;
    if (reviewMode === "missed") return;

    // Trigger an animation pulse + reshuffle unseen portion
    setShufflePulse((v) => v + 1);

    setCards((prev) => {
      const seen = prev.slice(0, index);
      const remaining = prev.slice(index);
      return [...seen, ...shuffleArray(remaining)];
    });
    setFlipped(false);
  }

  function mark(result: Result) {
    if (!currentCard || loading || loadingMore) return;

    setResults((prev) => ({ ...prev, [index]: result }));

    const pos = activeIndices.indexOf(index);
    if (pos !== -1 && pos + 1 < activeIndices.length) {
      setIndex(activeIndices[pos + 1]);
    }
    setFlipped(false);
  }

  function resetStats() {
    setResults({});
    setReviewMode("all");
    setIndex(0);
    setFlipped(false);
  }

  // Keyboard: arrows only move, never fetch
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName?.toLowerCase();
      const isTyping = tag === "input" || tag === "textarea" || el?.isContentEditable;
      if (isTyping) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextCard();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevCard();
      } else if (e.key === " ") {
        e.preventDefault();
        if (currentCard) setFlipped((v) => !v);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, activeIndices, loading, loadingMore, currentCard]);

  const topRightIndicator =
    cards.length > 0 ? `${activePos + 1} / ${activeIndices.length}` : "No deck yet";

  const canPrev = activePos > 0;
  const canNext = activePos + 1 < activeIndices.length;

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-white">
      <div className="mx-auto max-w-4xl px-4 py-10">
        {/* Top header (topic + CTAs) */}
        <div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-zinc-950">
                Flashcard Generator
              </h1>
              <p className="mt-1 text-sm text-zinc-600">
                Generate 10 cards at a time. Move between cards with directional arrow keys.
              </p>
            </div>

            <div className="text-sm text-zinc-600">
              {loading && <Spinner label="Generating 10…" />}
              {!loading && loadingMore && <Spinner label="Generating next 10…" />}
              {!loading && !loadingMore && error && (
                <span className="text-sm text-red-600">{error}</span>
              )}
            </div>
          </div>

          {/* Topic input row */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full">
              <label className="mb-2 block text-xs font-semibold text-zinc-700">
                Topic
              </label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") generate10();
                }}
                placeholder='Try: "Korean Food"'
                className="h-12 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-base outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </div>

            <button
              type="button"
              onClick={generate10}
              disabled={loading || !topic.trim()}
              className="h-12 shrink-0 rounded-2xl bg-blue-600 px-6 text-base font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Generating…" : "Generate 10"}
            </button>

            <button
              type="button"
              onClick={getNext10}
              disabled={!topic.trim() || loading || loadingMore}
              className="h-12 shrink-0 rounded-2xl border border-blue-200 bg-white px-5 text-base font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
            >
              Get next 10
            </button>
          </div>

          {/* Secondary controls row */}
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFlipped((v) => !v)}
              disabled={!currentCard || loading || loadingMore}
              className="h-11 rounded-2xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Flip (Space)
            </button>

            <button
              type="button"
              onClick={() => mark("correct")}
              disabled={!currentCard || loading || loadingMore}
              className="h-11 rounded-2xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              ✅ Correct
            </button>

            <button
              type="button"
              onClick={() => mark("missed")}
              disabled={!currentCard || loading || loadingMore}
              className="h-11 rounded-2xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              ❌ Missed
            </button>

            <button
              type="button"
              onClick={() => setReviewMode((m) => (m === "all" ? "missed" : "all"))}
              disabled={cards.length === 0 || (reviewMode === "all" && missedIndices.length === 0)}
              className="h-11 rounded-2xl border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
            >
              {reviewMode === "all"
                ? `Review missed (${missedIndices.length})`
                : "Back to all"}
            </button>

            <button
              type="button"
              onClick={shuffleRemaining}
              disabled={cards.length === 0 || loading || loadingMore || reviewMode === "missed"}
              className="h-11 rounded-2xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
              title={reviewMode === "missed" ? "Shuffle disabled in Missed mode" : ""}
            >
              Shuffle remaining
            </button>

            <button
              type="button"
              onClick={resetStats}
              disabled={cards.length === 0 && correctCount === 0 && missedCount === 0}
              className="h-11 rounded-2xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              Reset stats
            </button>
          </div>
        </div>

        {/* Above-card top-right stats */}
        <div className="mt-8 flex items-end justify-between">
          <div className="text-sm text-zinc-600">
            {totalLoaded > 0 && (
              <>
                Mode:{" "}
                <span className="font-semibold text-zinc-900">
                  {reviewMode === "all" ? "All loaded" : "Missed only"}
                </span>
              </>
            )}
          </div>

          <div className="text-right text-sm text-zinc-600">
            <div className="font-semibold text-zinc-900">{topRightIndicator}</div>
            <div className="mt-1">
              <span className="font-semibold text-zinc-900">{correctCount}</span> correct ·{" "}
              <span className="font-semibold text-zinc-900">{missedCount}</span> missed
            </div>
          </div>
        </div>

        {/* Card area + shuffle animation wrapper */}
        <div className="mt-3">
          {currentCard ? (
            <motion.div
              // pulse key triggers a fresh animation on shuffle click
              key={shufflePulse}
              initial={{ rotate: 0, scale: 1, x: 0 }}
              animate={{
                // a quick "riffle" / "wobble" style shuffle
                rotate: [0, -1.2, 1.2, -0.8, 0.8, 0],
                x: [0, -8, 8, -6, 6, 0],
                scale: [1, 0.99, 1.01, 0.995, 1.005, 1],
              }}
              transition={{ duration: 0.35, ease: "easeInOut" }}
            >
              <Flashcard
                card={currentCard}
                flipped={flipped}
                onFlip={() => setFlipped((v) => !v)}
              />
            </motion.div>
          ) : (
            <div className="rounded-3xl border border-dashed border-blue-200 bg-white p-10 text-center text-zinc-600">
              <div className="text-lg font-semibold text-zinc-900">Ready when you are.</div>
              <div className="mt-2 text-sm">
                Enter a topic and click <span className="font-semibold">Generate 10</span>.
              </div>
            </div>
          )}
        </div>

        {/* Prev/Next below card */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={prevCard}
            disabled={loading || loadingMore || !canPrev}
            className="h-12 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-base font-semibold text-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
          >
            Prev (←)
          </button>

          <button
            type="button"
            onClick={nextCard}
            disabled={loading || loadingMore || !canNext}
            className="h-12 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-base font-semibold text-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
          >
            Next (→)
          </button>
        </div>

        {/* Progress bar + remaining near bottom */}
        {totalLoaded > 0 && (
          <div className="mt-4 rounded-3xl border border-blue-100 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-sm text-zinc-600">
              <div>
                Remaining:{" "}
                <span className="font-semibold text-zinc-900">{remainingInMode}</span>
              </div>
              <div>
                {reviewMode === "all" ? "Loaded deck" : "Missed deck"}
              </div>
            </div>
            <div className="mt-3">
              <ProgressBar value={progress} />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
