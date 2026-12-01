import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StudyView } from "../src/components/StudyView";
import { bibliographyCitation, materialKindLabel } from "../src/strings";
import type {
  BibliographyEntry,
  Course,
  Topic,
  TopicStudy,
  ViewData,
} from "../src/types";
import { createRuntimeDom } from "./runtimeDom";

const EMPTY_STUDY: TopicStudy = {
  readings: [],
  exercises: [],
  recommended: [],
  materials: [],
};

function makeTopic(
  id: string,
  week: number,
  title: string,
  prerequisites: string[],
  study: TopicStudy,
): Topic {
  return {
    id,
    week,
    sub_cpmk: `Sub-CPMK ${week}`,
    title,
    prerequisites,
    reference: {
      availability: "none",
      slide_file_titles: [],
      slide_numbers_by_key: {},
      lab_topic: null,
      location_label: null,
      question_codes: [],
      provenance: "Test fixture",
      publication_ready: false,
      material_keys: [],
      supporting_materials: [],
    },
    study,
  };
}

const prior = makeTopic("prior", 4, "Prior topic", [], EMPTY_STUDY);

const study: TopicStudy = {
  readings: [
    {
      id: "reading:one",
      title: "Reading files",
      kind: null,
      source: "Think Python",
      locator: "Chapter 13",
      url: "https://example.com/read",
      note: "Read before the lab.",
    },
    {
      id: "reading:two",
      title: "Course guide notes",
      kind: null,
      source: "Course guide",
      locator: null,
      url: null,
      note: null,
    },
  ],
  exercises: [
    {
      id: "exercise:one",
      title: "File practice",
      kind: "practice_set",
      source: "Snakify",
      locator: "Lesson 1",
      url: "https://example.com/practice",
      note: null,
    },
  ],
  recommended: [
    {
      id: "recommended:one",
      title: "Watch the file lesson",
      kind: null,
      source: "DDP 1 MOOC",
      locator: null,
      url: "https://example.com/video",
      note: null,
    },
  ],
  materials: [
    {
      key: "slide:one",
      title: "Text Files",
      kind: "slide",
      slide_numbers: [1, 2],
    },
    {
      key: "lab:one",
      title: "Lab 04",
      kind: "lab",
      slide_numbers: [],
    },
  ],
};

const topic = makeTopic("topic", 5, "Text files and exceptions", ["prior"], study);

const bibliography: BibliographyEntry[] = [
  {
    id: "think-python",
    kind: "open_textbook",
    title: "Think Python",
    authors: ["Allen B. Downey"],
    edition: "3rd",
    year: 2023,
    publisher: "Green Tea Press",
    url: "https://example.com/think-python",
  },
  {
    id: "course-guide",
    kind: "course_notes",
    title: "Course guide",
    authors: [],
    edition: null,
    year: null,
    publisher: "DDP 1 teaching team",
    url: null,
  },
];

const course: Course = {
  id: "test-course",
  code: "TEST",
  name: "Test course",
  term: "Test term",
  reviewed_on: "2026-11-28",
  source_scope_label: "Test fixture",
  audit_status: "Not Audited",
  topics: [prior, topic],
  edges: [],
  unassigned_materials: [],
  bibliography,
};

const view: ViewData = {
  labels: {
    prior: "Prior topic",
    topic: "Text files and exceptions",
  },
  prerequisites: { prior: [], topic: ["prior"] },
  dependents: { prior: ["topic"], topic: [] },
  chain: { prior: 1 },
  statuses: { prior: "Covered", topic: "Partial" },
  recommendation: {
    eligible: [],
    next_topic: null,
    blocking: [],
    warnings: [],
  },
  errors: [],
  counts: {
    topics: 2,
    edges: 1,
    covered: 1,
    partial: 1,
    missing: 0,
  },
};

function renderStudy(
  selected: Topic = topic,
  selectedCourse: Course = course,
): string {
  return renderToStaticMarkup(
    <StudyView
      course={selectedCourse}
      topic={selected}
      view={view}
      statuses={{ prior: "Covered", topic: "Partial" }}
      onSelectTopic={() => {}}
    />,
  );
}

describe("bibliographyCitation", () => {
  test("does not repeat an author that is also the publisher", () => {
    expect(
      bibliographyCitation({
        authors: ["Python Software Foundation"],
        edition: null,
        year: null,
        publisher: "Python Software Foundation",
      }),
    ).toBe("Python Software Foundation");
  });

  test("normalizes material kind labels and preserves unknown kinds", () => {
    expect(materialKindLabel("slide")).toBe("Slide");
    expect(materialKindLabel("practice")).toBe("Practice");
    expect(materialKindLabel("custom")).toBe("custom");
  });
});

describe("StudyView topic header", () => {
  test("uses polished topic labels in the shared reading page heading", () => {
    const polishedPrior = makeTopic(
      "ddp1-w06-functions",
      4,
      "Functions, Parameters, and Type Hints",
      [],
      EMPTY_STUDY,
    );
    const polishedTopic = makeTopic(
      "ddp1-w05-text-files",
      5,
      "Text Files and Exception Handling",
      [polishedPrior.id],
      EMPTY_STUDY,
    );
    const markup = renderToStaticMarkup(
      <StudyView
        course={{ ...course, topics: [polishedPrior, polishedTopic] }}
        topic={polishedTopic}
        view={{
          ...view,
          labels: {
            [polishedPrior.id]: polishedPrior.title,
            [polishedTopic.id]: polishedTopic.title,
          },
          prerequisites: {
            [polishedPrior.id]: [],
            [polishedTopic.id]: [polishedPrior.id],
          },
        }}
        statuses={{ [polishedTopic.id]: "Partial" }}
        onSelectTopic={() => {}}
      />,
    );

    expect(markup).toContain('class="gf-page gf-reading-page gf-study"');
    expect(markup).toContain('class="gf-study-head gf-reading-head"');
    expect(markup).toContain(
      'class="gf-page-title">Text files and exception handling</h2>',
    );
    expect(markup).toContain(
      'class="gf-study-prerequisite" title="Functions, parameter passing, and type hints"',
    );
    expect(markup).not.toContain("Text Files and Exception Handling");
    expect(markup).not.toContain("Functions, Parameters, and Type Hints");
  });

  test("centers the selected topic and its study sections", () => {
    const markup = renderStudy();

    expect(markup).toContain('class="gf-study-meta"');
    expect(markup).toContain('class="gf-study-meta-item"');
    expect(markup).toContain("Week 5");
    expect(markup).toContain("Text files and exceptions");
    expect(markup).toContain("Sub-CPMK 5");
    expect(markup).toContain("Partial");
    expect(markup).toContain("Prior topic");
    expect(markup).toContain("Readings");
    expect(markup).toContain("Exercises");
    expect(markup).toContain("Recommended resources");
    expect(markup).toContain("Materials");
    expect(markup).toContain('class="gf-study-prerequisite"');
  });

  test("renders readings, exercises, recommendations, and materials", () => {
    const markup = renderStudy();

    expect(markup).toContain("Reading files");
    expect(markup).toContain("Think Python, Chapter 13");
    expect(markup).toContain("Read before the lab.");
    expect(markup).toContain('class="gf-source-pill is-practice"');
    expect(markup).toContain("Snakify, Lesson 1");
    expect(markup).toContain("Watch the file lesson");
    expect(markup).toContain("Text Files");
    expect(markup).toContain('class="gf-source-pill is-slide"');
    expect(markup).toContain("Deck slides 1, 2");
    expect(markup).toContain('class="gf-source-pill is-lab"');
    expect(markup).toContain("Lab 04");
  });

  test("marks external links and no-link items clearly", () => {
    const markup = renderStudy();

    expect(markup).toContain(
      'href="https://example.com/read" target="_blank" rel="noreferrer"',
    );
    expect(markup).toContain(
      'href="https://example.com/practice" target="_blank" rel="noreferrer"',
    );
    expect(markup).toContain(
      'href="https://example.com/video" target="_blank" rel="noreferrer"',
    );
    expect(markup).toContain(
      '<span class="gf-sr-only">No public link</span>',
    );
    expect(markup).not.toContain("gf-study-row-state");
    expect(markup).toContain("Course guide notes");
  });

  test("shows empty states when a topic has no published content", () => {
    const empty = makeTopic("empty", 6, "Empty topic", [], EMPTY_STUDY);
    const markup = renderStudy(empty, {
      ...course,
      topics: [prior, empty],
    });

    expect(markup).toContain("No published readings for this topic yet.");
    expect(markup).toContain("No published exercises for this topic yet.");
    expect(markup).toContain(
      "No published recommendations for this topic yet.",
    );
    expect(markup).toContain("No published materials for this topic yet.");
  });
});

describe("StudyView interactions", () => {
  test("selects a prerequisite and opens the course bibliography", async () => {
    const selected: string[] = [];
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <StudyView
          course={course}
          topic={topic}
          view={view}
          statuses={{ prior: "Covered", topic: "Partial" }}
          onSelectTopic={(id) => selected.push(id)}
        />,
      );

      const prerequisite = runtime.query<HTMLButtonElement>(
        ".gf-study-prerequisite",
      );
      await act(async () => {
        prerequisite.click();
      });
      expect(selected).toEqual(["prior"]);

      const bibliographyButton = runtime.query<HTMLButtonElement>(
        ".gf-study-bibliography-head",
      );
      expect(bibliographyButton.getAttribute("aria-expanded")).toBe("false");
      expect(
        runtime.container.querySelector(".gf-study-bibliography-body"),
      ).toBeNull();
      await act(async () => {
        bibliographyButton.click();
      });
      expect(bibliographyButton.getAttribute("aria-expanded")).toBe("true");
      expect(
        runtime
          .query(".gf-study-bibliography-body")
          .classList.contains("is-open"),
      ).toBe(true);

      const sources = Array.from(
        runtime.container.querySelectorAll(".gf-study-source"),
      );
      expect(sources).toHaveLength(2);
      expect(
        sources[0].querySelector(".gf-source-pill")?.textContent,
      ).toBe("Textbook");
      expect(
        sources[0].querySelector(".gf-source-pill")?.classList.contains(
          "is-textbook",
        ),
      ).toBe(true);
      expect(sources[0].textContent).toContain("Think Python");
      expect(sources[0].textContent).toContain(
        "Allen B. Downey, 3rd edition, 2023, Green Tea Press",
      );
      expect(sources[0].textContent).not.toContain("Open textbook");
      expect(
        sources[1].querySelector(".gf-source-pill")?.textContent,
      ).toBe("Course notes");
      expect(
        sources[1].querySelector(".gf-source-pill")?.classList.contains(
          "is-notes",
        ),
      ).toBe(true);
      expect(sources[1].textContent).toContain("No public link");
      expect(
        sources[1].querySelector(".gf-sr-only")?.textContent,
      ).toBe("No public link");
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("StudyView section rhythm", () => {
  test("uses the section heading gap and an on-scale body gap", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const body = css.match(/\.gf-study-body \{([\s\S]*?)\n\}/)?.[1];
    const head = css.match(/\.gf-study-section-head \{([\s\S]*?)\n\}/)?.[1];
    const bibliography = css.match(
      /\.gf-study-bibliography-head \{([\s\S]*?)\n\}/,
    )?.[1];
    const empty = css.match(/\.gf-study-empty \{([\s\S]*?)\n\}/)?.[1];
    const firstRow = css.match(
      /\.gf-study-list \.gf-study-row:first-child \{([\s\S]*?)\n\}/,
    )?.[1];

    expect(css).toContain("--gf-heading-gap: var(--gf-space-12)");
    expect(body).toContain("gap: var(--gf-space-24)");
    expect(head).toContain("margin-bottom: var(--gf-heading-gap)");
    expect(bibliography).toContain("margin-bottom: var(--gf-heading-gap)");
    expect(empty).not.toContain("padding-top");
    expect(firstRow).toContain("padding-top: 0");
  });
});
