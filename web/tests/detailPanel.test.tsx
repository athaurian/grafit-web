import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DetailPanel,
  TransparencyDetails,
} from "../src/components/DetailPanel";
import { Icon } from "../src/components/Icon";
import type { Course, Topic, ViewData } from "../src/types";
import { createRuntimeDom } from "./runtimeDom";

const topic: Topic = {
  id: "foundations",
  week: 1,
  sub_cpmk: "Test learning outcome",
  title: "Foundations",
  prerequisites: [],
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
  study: {
    readings: [],
    exercises: [],
    recommended: [],
    materials: [],
  },
};

const course: Course = {
  id: "test-course",
  code: "TEST",
  name: "Test course",
  term: "Test term",
  reviewed_on: "2026-11-28",
  source_scope_label: "Test fixture",
  audit_status: "Not Audited",
  topics: [topic],
  edges: [],
  unassigned_materials: [],
  bibliography: [],
};

const view: ViewData = {
  labels: { foundations: "Foundations" },
  prerequisites: { foundations: [] },
  dependents: { foundations: [] },
  chain: {},
  statuses: { foundations: "Missing" },
  recommendation: {
    eligible: [],
    next_topic: null,
    blocking: [],
    warnings: [],
  },
  errors: [],
  counts: {
    topics: 1,
    edges: 0,
    covered: 0,
    partial: 0,
    missing: 1,
  },
};

function renderTransparency({
  publicationReady = false,
  auditStatus = "Not Audited",
  scopeLabel = "Test fixture",
}: {
  publicationReady?: boolean;
  auditStatus?: string;
  scopeLabel?: string;
} = {}) {
  const transparencyTopic: Topic = {
    ...topic,
    reference: {
      ...topic.reference,
      publication_ready: publicationReady,
    },
  };
  const transparencyCourse: Course = {
    ...course,
    audit_status: auditStatus,
    source_scope_label: scopeLabel,
  };
  return renderToStaticMarkup(
    <TransparencyDetails
      course={transparencyCourse}
      topic={transparencyTopic}
    />,
  );
}

describe("DetailPanel status control", () => {
  test("renders a compact inline status control without the extra subtitle", () => {
    const markup = renderToStaticMarkup(
      <DetailPanel
        course={course}
        topic={topic}
        view={view}
        statuses={{ foundations: "Missing" }}
        onSelectTopic={() => {}}
        onStatusChange={() => {}}
        onClose={() => {}}
        onOpenStudy={() => {}}
      />,
    );

    expect(markup).toContain(
      'class="gf-detail-status"><span class="gf-detail-status-label">Status</span><button',
    );
    expect(markup).toContain('aria-label="Status: Missing"');
    expect(markup).not.toContain("Topic mastery");
    expect(markup).not.toContain("Download JSON");
    expect(markup).not.toContain("Reset all progress");
    expect(markup).toContain("Foundational topic");
    expect(markup).not.toContain("None. This is a foundational topic.");
  });
});

describe("DetailPanel study action", () => {
  test("renders a full-width outlined button below the status row", () => {
    const markup = renderToStaticMarkup(
      <DetailPanel
        course={course}
        topic={topic}
        view={view}
        statuses={{ foundations: "Missing" }}
        onSelectTopic={() => {}}
        onStatusChange={() => {}}
        onClose={() => {}}
        onOpenStudy={() => {}}
      />,
    );
    const studyIcon = renderToStaticMarkup(
      <Icon slot="icon" name="menu-book" size={18} />,
    );

    expect(markup).toContain('class="gf-detail-study"');
    expect(markup).toContain(studyIcon);
    expect(markup).toContain("Open in Study");
    expect(markup.indexOf('class="gf-detail-study"')).toBeGreaterThan(
      markup.indexOf('class="gf-detail-status"'),
    );

    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const studyRule = css.match(/\.gf-detail-study \{([\s\S]*?)\n\}/)?.[1];
    expect(studyRule).toBeDefined();
    expect(studyRule).toContain("width: 100%");
    expect(studyRule).toContain("margin-bottom: var(--gf-space-20)");
    expect(studyRule).toContain(
      "--md-outlined-button-container-height: var(--gf-control-height-md)",
    );
  });

  test("opens Study when the outlined button is clicked", async () => {
    let opened = 0;
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <DetailPanel
          course={course}
          topic={topic}
          view={view}
          statuses={{ foundations: "Missing" }}
          onSelectTopic={() => {}}
          onStatusChange={() => {}}
          onClose={() => {}}
          onOpenStudy={() => {
            opened += 1;
          }}
        />,
      );
      const button = runtime.query(".gf-detail-study");
      expect(button.tagName.toLowerCase()).toBe("md-outlined-button");

      await act(async () => {
        button.click();
      });
      expect(opened).toBe(1);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("DetailPanel link rows", () => {
  test("selects a prerequisite from its link row", async () => {
    const linkedView: ViewData = {
      ...view,
      labels: {
        foundations: "Foundations",
        prior: "Prior topic",
        next: "Next topic",
      },
      prerequisites: { foundations: ["prior"] },
      dependents: { foundations: ["next"] },
    };
    const selected: string[] = [];
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <DetailPanel
          course={course}
          topic={topic}
          view={linkedView}
          statuses={{ foundations: "Missing" }}
          onSelectTopic={(id) => selected.push(id)}
          onStatusChange={() => {}}
          onClose={() => {}}
          onOpenStudy={() => {}}
        />,
      );
      const link = runtime.query<HTMLButtonElement>(
        ".gf-section-body .gf-link-line",
      );
      expect(link.tagName).toBe("BUTTON");
      expect(link.querySelector("svg")).not.toBeNull();
      expect(link.querySelector(".gf-link-row")?.textContent).toBe(
        "Prior topic",
      );

      const icon = link.querySelector("svg");
      if (!icon) throw new Error("Missing relationship icon");

      await act(async () => {
        icon.dispatchEvent(
          new runtime.window.MouseEvent("click", { bubbles: true }),
        );
      });
      expect(selected).toEqual(["prior"]);
    } finally {
      await runtime.cleanup();
    }
  });

  test("mounts only the open section bodies", async () => {
    const linkedView: ViewData = {
      ...view,
      labels: {
        foundations: "Foundations",
        prior: "Prior topic",
        next: "Next topic",
      },
      prerequisites: { foundations: ["prior"] },
      dependents: { foundations: ["next"] },
    };
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <DetailPanel
          course={course}
          topic={topic}
          view={linkedView}
          statuses={{ foundations: "Missing" }}
          onSelectTopic={() => {}}
          onStatusChange={() => {}}
          onClose={() => {}}
          onOpenStudy={() => {}}
        />,
      );

      const headings = Array.from(
        runtime.container.querySelectorAll<HTMLButtonElement>(
          ".gf-section-head",
        ),
      );
      const prerequisites = headings.find((heading) =>
        heading.textContent?.startsWith("Prerequisites"),
      );
      const unlocks = headings.find((heading) =>
        heading.textContent?.startsWith("Unlocks"),
      );
      if (!prerequisites || !unlocks) throw new Error("Missing section heads");

      expect(prerequisites.getAttribute("aria-expanded")).toBe("true");
      expect(unlocks.getAttribute("aria-expanded")).toBe("false");
      expect(
        runtime.container.querySelectorAll(".gf-section-body"),
      ).toHaveLength(1);
      expect(
        runtime
          .query(".gf-section-body")
          .classList.contains("is-open"),
      ).toBe(true);

      await act(async () => {
        unlocks.click();
      });

      const bodies = Array.from(
        runtime.container.querySelectorAll(".gf-section-body"),
      );
      expect(bodies).toHaveLength(2);
      expect(
        bodies.every((body) => body.classList.contains("is-open")),
      ).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("DetailPanel polished labels", () => {
  test("uses polished titles and standardized relationship headings", async () => {
    const current: Topic = {
      ...topic,
      id: "ddp1-w06-functions",
      title: "Functions, Parameters, and Type Hints",
    };
    const prior: Topic = {
      ...topic,
      id: "ddp1-w05-text-files",
      title: "Text Files and Exception Handling",
    };
    const next: Topic = {
      ...topic,
      id: "ddp1-w07-collections",
      title: "Lists, Tuples, and Mutability",
    };
    const polishedView: ViewData = {
      ...view,
      labels: {
        [current.id]: current.title,
        [prior.id]: prior.title,
        [next.id]: next.title,
      },
      prerequisites: { [current.id]: [prior.id] },
      dependents: { [current.id]: [next.id] },
    };
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <DetailPanel
          course={{ ...course, topics: [current, prior, next] }}
          topic={current}
          view={polishedView}
          statuses={{ [current.id]: "Missing" }}
          onSelectTopic={() => {}}
          onStatusChange={() => {}}
          onClose={() => {}}
          onOpenStudy={() => {}}
        />,
      );

      expect(runtime.query(".gf-detail-title").textContent).toBe(
        "Functions, parameter passing, and type hints",
      );
      const headings = Array.from(
        runtime.container.querySelectorAll(".gf-section-head"),
      );
      expect(
        headings.some((heading) =>
          heading.textContent?.startsWith("Prerequisites"),
        ),
      ).toBe(true);
      expect(
        headings.some((heading) => heading.textContent?.startsWith("Unlocks")),
      ).toBe(true);
      expect(runtime.query(".gf-link-row").textContent).toBe(
        "Text files and exception handling",
      );

      const unlocks = headings.find((heading) =>
        heading.textContent?.startsWith("Unlocks"),
      );
      if (!unlocks) throw new Error("Missing Unlocks section");
      await act(async () => {
        unlocks.click();
      });
      const links = Array.from(
        runtime.container.querySelectorAll(".gf-link-row"),
      );
      expect(links.map((link) => link.textContent)).toEqual([
        "Text files and exception handling",
        "Lists, tuples, and mutability",
      ]);
      expect(runtime.container.textContent).not.toContain(
        "Functions, Parameters, and Type Hints",
      );
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("DetailPanel runtime reconciliation", () => {
  test("renders duplicate relationship rows without key warnings", async () => {
    const duplicateKeyTopic: Topic = {
      ...topic,
      reference: {
        ...topic.reference,
        availability: "present",
        slide_file_titles: ["First deck", "Second deck"],
        slide_numbers_by_key: {
          "slide:first": [1, 2],
          "slide:second": [3, 4],
        },
        material_keys: [
          "slide:first",
          "slide:second",
          "material:first",
          "material:second",
        ],
        location_label: "Room 1",
        supporting_materials: [
          {
            key: "material:first",
            title: "First supporting material",
            kind: "material",
          },
          {
            key: "material:second",
            title: "Second supporting material",
            kind: "material",
          },
        ],
      },
    };
    const duplicateKeyCourse: Course = {
      ...course,
      topics: [duplicateKeyTopic],
    };
    const duplicateKeyView: ViewData = {
      ...view,
      prerequisites: { foundations: ["prior", "prior"] },
      dependents: { foundations: ["next", "next"] },
      labels: {
        foundations: "Foundations",
        prior: "Prior topic",
        next: "Next topic",
      },
    };
    const runtime = await createRuntimeDom();
    const errors = runtime.captureConsoleErrors();

    try {
      await runtime.render(
        <DetailPanel
          course={duplicateKeyCourse}
          topic={duplicateKeyTopic}
          view={duplicateKeyView}
          statuses={{ foundations: "Missing" }}
          onSelectTopic={() => {}}
          onStatusChange={() => {}}
          onClose={() => {}}
          onOpenStudy={() => {}}
        />,
      );

      const headings = Array.from(
        runtime.container.querySelectorAll(".gf-section-head"),
      ).map((button) => button.textContent ?? "");
      expect(headings.some((text) => text.includes("References"))).toBe(false);
      expect(
        headings.some((text) => text.includes("Unassigned material")),
      ).toBe(false);
      expect(
        runtime.container.querySelectorAll(
          ".gf-section .gf-line:not(.gf-link-line)",
        ),
      ).toHaveLength(0);
      expect(runtime.container.querySelectorAll(".gf-link-line")).toHaveLength(
        2,
      );

      const unlocks = Array.from(
        runtime.container.querySelectorAll<HTMLButtonElement>(
          ".gf-section-head",
        ),
      ).find((button) => button.textContent?.startsWith("Unlocks"));
      if (!unlocks) throw new Error("Missing Unlocks section");
      await act(async () => {
        unlocks.click();
      });

      const relationshipRows = Array.from(
        runtime.container.querySelectorAll(".gf-link-line"),
      );
      expect(relationshipRows).toHaveLength(4);
      expect(
        relationshipRows.map((row) =>
          row.querySelector(".gf-link-row")?.textContent,
        ),
      ).toEqual([
        "Prior topic",
        "Prior topic",
        "Next topic",
        "Next topic",
      ]);
      expect(errors.join("\n")).not.toMatch(/same key|unique key/i);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("DetailPanel transparency", () => {
  test("uses a shared label and value grid with a stacked Scope line", () => {
    const markup = renderTransparency();
    const labels = Array.from(
      markup.matchAll(/<span class="gf-line-label">([^<]+)<\/span>/g),
      (match) => match[1],
    );

    expect(markup).toContain('<div class="gf-transparency">');
    expect(markup.match(/class="gf-line"/g)).toHaveLength(3);
    expect(labels).toEqual([
      "Scope",
      "Audit status",
      "Reviewed",
      "Archive readiness",
    ]);
  });

  test("shows Yes with the neutral publish icon when publication is ready", () => {
    const markup = renderTransparency({ publicationReady: true });
    const publishIcon = renderToStaticMarkup(<Icon name="publish" size={16} />);

    expect(markup).toContain(publishIcon);
    expect(markup).toContain(
      '<span class="gf-line-label">Archive readiness</span><span class="gf-line-value">Yes</span>',
    );
  });

  test("shows No with the same publish icon when publication is not ready", () => {
    const markup = renderTransparency({ publicationReady: false });
    const publishIcon = renderToStaticMarkup(<Icon name="publish" size={16} />);

    expect(markup).toContain(publishIcon);
    expect(markup).toContain(
      '<span class="gf-line-label">Archive readiness</span><span class="gf-line-value">No</span>',
    );
  });

  test("keeps source provenance in a source-only footnote", () => {
    const markup = renderTransparency({ publicationReady: true });

    expect(markup).toContain(
      '<p class="gf-footnote">Source: Test fixture.</p>',
    );
  });

  test("renders the source scope label verbatim", () => {
    const label =
      "Curriculum outcomes, reviewed slide sidecars, and current practice inventory. Draft prepared 27 November 2026.";
    const markup = renderTransparency({ scopeLabel: label });

    expect(markup).toContain(
      `<span class="gf-line-value">${label}</span>`,
    );
  });

  test("stacks only the Scope value below its label", () => {
    const markup = renderTransparency();
    const stacked = (markup.match(/<div class="gf-line[^"]*">/g) ?? []).filter(
      (line) => line.includes("is-stacked"),
    );

    expect(stacked).toEqual(['<div class="gf-line is-stacked">']);
    expect(markup).toContain('<span class="gf-line-label">Scope</span>');

    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    expect(css).toContain(".gf-transparency .gf-line.is-stacked {");
    expect(css).toContain(
      ".gf-transparency .gf-line.is-stacked .gf-line-value {",
    );
  });

  test("renders Not Audited in sentence case and preserves Audited", () => {
    const notAuditedMarkup = renderTransparency({ auditStatus: "Not Audited" });
    const auditedMarkup = renderTransparency({ auditStatus: "Audited" });

    expect(notAuditedMarkup).toContain(
      '<span class="gf-line-label">Audit status</span><span class="gf-line-value">Not audited</span>',
    );
    expect(notAuditedMarkup).not.toContain("Not Audited");
    expect(auditedMarkup).toContain(
      '<span class="gf-line-label">Audit status</span><span class="gf-line-value">Audited</span>',
    );
  });
});
