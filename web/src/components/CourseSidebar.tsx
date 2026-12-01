import { useMemo, useState } from "react";
import {
  SIDEBAR_ARIA,
  SIDEBAR_FILTER,
  SIDEBAR_NO_MATCH,
  topicCount,
} from "../strings";
import type { CourseMeta } from "../types";
import { Icon } from "./Icon";

interface Props {
  courses: CourseMeta[];
  activeId: string | null;
  onSelect: (id: string) => void;
}

export function CourseSidebar({ courses, activeId, onSelect }: Props) {
  const [filter, setFilter] = useState("");

  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return courses;
    return courses.filter((course) =>
      `${course.name} ${course.code}`.toLowerCase().includes(needle),
    );
  }, [courses, filter]);

  return (
    <aside
      id="course-sidebar"
      className="gf-sidebar"
      aria-label={SIDEBAR_ARIA}
    >
      <div className="gf-side-search-wrap">
        <md-outlined-text-field
          class="gf-field"
          label={SIDEBAR_FILTER}
          value={filter}
          onInput={(event: React.FormEvent<HTMLElement>) =>
            setFilter((event.target as HTMLInputElement).value)
          }
        >
          <span slot="leading-icon">
            <Icon name="search" size={18} />
          </span>
        </md-outlined-text-field>
      </div>
      <div className="gf-side-list">
        {visible.map((course) => (
          <button
            key={course.id}
            type="button"
            className={`gf-side-row${course.id === activeId ? " is-active" : ""}`}
            onClick={() => onSelect(course.id)}
            aria-current={course.id === activeId ? "true" : undefined}
            title={course.name}
          >
            <span className="gf-side-leading" aria-hidden="true">
              <Icon name="menu-book" size={18} />
            </span>
            <span className="gf-side-row-copy">
              <span className="gf-side-name">{course.name}</span>
              <span className="gf-side-meta">
                {course.code}, {topicCount(course.topic_count)}
              </span>
            </span>
          </button>
        ))}
        {visible.length === 0 && (
          <p className="gf-empty">{SIDEBAR_NO_MATCH}</p>
        )}
      </div>
    </aside>
  );
}
