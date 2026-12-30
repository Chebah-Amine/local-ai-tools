type Move = { label: string; onClick: () => void };

/** Back and forth between questions or cards, answered or not. */
export function Browse({
  previous,
  next,
}: {
  previous?: Move | undefined;
  next?: Move | undefined;
}) {
  return (
    <nav className="browse" aria-label="Parcourir">
      {previous && (
        <button type="button" className="proceed" onClick={previous.onClick}>
          {previous.label}
        </button>
      )}
      {next && (
        <button type="button" className="proceed forth" onClick={next.onClick}>
          {next.label}
        </button>
      )}
    </nav>
  );
}
