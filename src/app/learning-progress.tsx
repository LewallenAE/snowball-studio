import type { Track } from "../content/types";
import { learningLevels, type SavedProgress } from "../lib/levels";

export function LearningProgress({
  tracks,
  selected,
  saved,
}: {
  tracks: readonly Track[];
  selected: number;
  saved: SavedProgress | null;
}) {
  const levels = saved ? learningLevels(tracks, saved) : null;
  const current = levels?.bars.find((track) => track.id === selected);
  const renderBar = (track: NonNullable<typeof current>) => (
    <div className="learning-bar">
      <div className="learning-bar-label">
        <strong>{track.title}</strong>
        <small>
          {track.complete ? "LEVEL EARNED" : track.done + " / " + track.total}
        </small>
      </div>
      <progress
        aria-label={track.title + " progress"}
        value={track.done}
        max={track.total}
      />
      <p>
        {track.lessons}/{track.lessonTotal} lessons locked in · {track.bosses}/
        {track.bossTotal} bosses qualified
      </p>
    </div>
  );
  return (
    <div
      className="learning-progress"
      role="region"
      aria-label="Progress and levels"
    >
      <div className="learning-bar-label">
        <small>PROGRESS &amp; LEVELS</small>
        {levels && (
          <small>
            {levels.badges.length} / {tracks.length} LEVELS
          </small>
        )}
      </div>
      {current && levels ? (
        <>
          {renderBar(current)}
          {levels.badges.length > 0 && (
            <p className="learning-earned">
              <strong>Earned levels:</strong>{" "}
              {levels.badges.map((track) => track.title).join(" + ")}
            </p>
          )}
          {levels.milestones.length > 0 && (
            <ul
              className="learning-milestones"
              aria-label="Competency milestones"
            >
              {levels.milestones.map(({ title, description }) => (
                <li key={title}>
                  <strong>{title}</strong>
                  {description}
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary>All levels and how to earn them</summary>
            <p>
              Lock in each lesson and qualify each Unit Boss to earn that
              track’s level. Complete tracks in any order to unlock competency
              milestones. These reflect curriculum work, not a hiring guarantee.
            </p>
            {levels.bars
              .filter((track) => track.id !== selected)
              .map((track) => (
                <div key={track.id}>{renderBar(track)}</div>
              ))}
            {levels.upcoming.length > 0 && (
              <ul
                className="learning-milestones learning-upcoming"
                aria-label="Milestones to work toward"
              >
                {levels.upcoming.map(({ title, description, requires }) => (
                  <li key={title}>
                    <strong>{title}</strong>
                    {description}
                    <p>
                      To earn:{" "}
                      {requires
                        .filter(
                          (id) =>
                            !levels.badges.some((badge) => badge.id === id),
                        )
                        .map(
                          (id) =>
                            tracks.find((track) => track.id === id)?.title,
                        )
                        .join(" + ")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </details>
        </>
      ) : (
        <p>Saved progress appears when you sign in.</p>
      )}
    </div>
  );
}
