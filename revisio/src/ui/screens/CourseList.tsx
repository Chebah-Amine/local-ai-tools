import type { CourseView } from "../library.ts";
import { hue } from "./hue.ts";
import { Message } from "./Message.tsx";

export function CourseMarks({ course }: { course: CourseView }) {
  return (
    <>
      {course.splitFailed && <span className="mark">découpage échoué</span>}
      {course.toRegenerate && <span className="mark">à régénérer</span>}
    </>
  );
}

export function CourseList({ courses }: { courses: CourseView[] }) {
  if (courses.length === 0) {
    return (
      <Message title="Aucun cours pour l'instant.">
        Placez les fichiers d'un cours dans <code>cours/&lt;dossier&gt;/</code>,
        puis lancez <code>npm run generate -- &lt;course-slug&gt;</code>.
      </Message>
    );
  }
  return (
    <>
      <h1 className="brand">Revisio</h1>
      <ul className="courses">
        {courses.map((course) => (
          <li key={course.slug}>
            <a className="course" href={`#/${course.slug}`}>
              <h2 className="course-title">
                <span className="name">{course.title}</span>
                <CourseMarks course={course} />
              </h2>
              <span className="strips" aria-hidden="true">
                {course.chapters.map((chapter, rank) => (
                  <i key={chapter.id} className={hue(rank)}>
                    {rank + 1}
                  </i>
                ))}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
