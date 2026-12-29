import { Sources } from "../notes/text.tsx";

type Props = {
  /** Labels of the sources of the cited elements. */
  sources: string[];
  /** Whether a correction is cited. */
  correction: boolean;
};

/** Where the course says it, under a corrected question or a flipped card. */
export function Origin({ sources, correction }: Props) {
  return (
    <>
      {sources.length > 0 && <Sources sources={sources} />}
      {correction && <p className="flag">Correction</p>}
    </>
  );
}
