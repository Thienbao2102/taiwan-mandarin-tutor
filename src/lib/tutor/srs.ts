import type { FlashcardItem } from "@/types/tutor";

export type SrsRating = "again" | "hard" | "good" | "easy";

/**
 * SM-2 Spaced Repetition calculation used for both guest mode and Supabase persistence.
 */
export function calculateNextSrsState(
  card: Pick<FlashcardItem, "easeFactor" | "intervalDays" | "repetitions">,
  rating: SrsRating
): {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
} {
  const qualityMap: Record<SrsRating, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };

  const q = qualityMap[rating];
  let ef = Number(card.easeFactor) || 2.5;
  let reps = card.repetitions || 0;
  let interval = card.intervalDays || 0;

  if (q < 3) {
    reps = 0;
    interval = 1;
  } else {
    if (reps === 0) {
      interval = rating === "easy" ? 4 : 1;
    } else if (reps === 1) {
      interval = rating === "hard" ? 3 : 6;
    } else {
      const modifier = rating === "hard" ? 0.8 : rating === "easy" ? 1.3 : 1;
      interval = Math.max(1, Math.round(interval * ef * modifier));
    }
    reps += 1;
  }

  ef = Math.max(1.3, Number((ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)));

  const nextDate = new Date();
  if (rating === "again") {
    // Re-queue in 10 minutes for immediate reinforcement
    nextDate.setMinutes(nextDate.getMinutes() + 10);
  } else {
    nextDate.setDate(nextDate.getDate() + interval);
  }

  return {
    easeFactor: ef,
    intervalDays: interval,
    repetitions: reps,
    nextReviewAt: nextDate.toISOString(),
  };
}
