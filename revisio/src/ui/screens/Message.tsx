import type { ReactNode } from "react";
import { hue } from "./hue.ts";
import { Icon } from "./Icon.tsx";

export function BackToCourses() {
  return (
    <nav>
      <a className="back" href="#/">
        <Icon name="left" />
        Tous les cours
      </a>
    </nav>
  );
}

type Props = {
  title: string;
  children?: ReactNode;
  back?: boolean;
  alert?: boolean;
  loading?: boolean;
};

/** A screen that only says something: no course, an error, a wait. */
export function Message({ title, children, back, alert, loading }: Props) {
  return (
    <>
      <p className="brand">Revisio</p>
      {back && <BackToCourses />}
      <div className="message" role={alert ? "alert" : undefined}>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
        {loading && (
          <div className="wait" aria-hidden="true">
            {[0, 1, 2, 3].map((rank) => (
              <i key={rank} className={hue(rank)} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export function Loading() {
  return <Message title="Chargement…" loading />;
}

export function Unreachable() {
  return (
    <Message title="Impossible de lire les cours" alert>
      Vérifiez que Revisio est toujours ouvert, puis rechargez la page.
    </Message>
  );
}
