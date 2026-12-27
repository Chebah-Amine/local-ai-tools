const PATHS = {
  left: "M12.5 4 6.5 10l6 6",
  right: "m7.5 4 6 6-6 6",
  list: "M4 5.5h12M4 10h12M4 14.5h7",
  slide: "M3 4h14v9H3zM10 13v3.5M7 16.5h6",
};

type Props = { name: keyof typeof PATHS; size?: number };

export function Icon({ name, size = 20 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
