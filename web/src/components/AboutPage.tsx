import { useEffect, useRef } from "react";
import { useDismissLayer } from "./DismissalProvider";
import type { Theme } from "../theme/theme";
import {
  ABOUT_APPEARANCE_TITLE,
  ABOUT_ATTRIBUTIONS_INTRO,
  ABOUT_BACK,
  ABOUT_ATTRIBUTIONS_TITLE,
  ABOUT_CONTRIBUTOR_LINK,
  ABOUT_CONTRIBUTOR_NAME,
  ABOUT_CONTRIBUTOR_ROLE,
  ABOUT_CONTRIBUTORS_TITLE,
  ABOUT_FEATURES_TITLE,
  ABOUT_FONTS,
  ABOUT_GITHUB,
  ABOUT_GRAPH_TEXT,
  ABOUT_GRAPH_TITLE,
  ABOUT_INTRO,
  ABOUT_LIMITATIONS_GUIDANCE,
  ABOUT_LIMITATIONS_PREREQUISITES,
  ABOUT_LIMITATIONS_PROGRESS,
  ABOUT_LIMITATIONS_RECOMMENDATIONS,
  ABOUT_LIMITATIONS_TITLE,
  ABOUT_MEANING,
  ABOUT_M3_TEXT,
  ABOUT_M3_TITLE,
  ABOUT_MATRIX_TEXT,
  ABOUT_MATRIX_TITLE,
  ABOUT_NAME_PRONUNCIATION,
  ABOUT_THEME_DESCRIPTION,
  ABOUT_THEME_LABEL,
  ABOUT_REFERENCE_CS_UI,
  ABOUT_REFERENCE_CS_UI_DESCRIPTION,
  ABOUT_REFERENCE_ALGEBRICA,
  ABOUT_REFERENCE_ALGEBRICA_DESCRIPTION,
  ABOUT_REFERENCE_OBSIDIAN,
  ABOUT_REFERENCE_OBSIDIAN_DESCRIPTION,
  ABOUT_REFERENCE_ROADMAP,
  ABOUT_REFERENCE_ROADMAP_DESCRIPTION,
} from "../strings";
import coursevizIcon from "../assets/courseviz.png";
import faviconDarkUrl from "../assets/favicon.svg";
import faviconLightUrl from "../assets/favicon-light.svg";
import { Icon } from "./Icon";

const FEATURES = [
  {
    icon: "table-view",
    title: ABOUT_MATRIX_TITLE,
    text: ABOUT_MATRIX_TEXT,
  },
  {
    icon: "account-tree",
    title: ABOUT_GRAPH_TITLE,
    text: ABOUT_GRAPH_TEXT,
  },
  {
    icon: "palette",
    title: ABOUT_M3_TITLE,
    text: ABOUT_M3_TEXT,
  },
] as const;

export function AboutPage({
  hidden = false,
  theme,
  onBack,
  onToggleTheme,
}: {
  hidden?: boolean;
  theme: Theme;
  onBack: () => void;
  onToggleTheme: (theme: Theme) => void;
}) {
  const backRef = useRef<HTMLAnchorElement>(null);

  useDismissLayer(!hidden, onBack);

  useEffect(() => {
    if (!hidden) backRef.current?.focus();
  }, [hidden]);

  return (
    <div className="gf-scroll" hidden={hidden}>
      <article className="gf-page gf-about">
        <div className="gf-about-nav">
          <a
            ref={backRef}
            className="gf-about-back"
            href="#app"
            onClick={(event) => {
              event.preventDefault();
              onBack();
            }}
          >
            <Icon name="arrow-back" size={16} />
            {ABOUT_BACK}
          </a>
        </div>
        <div className="gf-about-definition">
          <h1 className="gf-about-name">
            <img
              className="gf-about-mark"
              src={theme === "light" ? faviconLightUrl : faviconDarkUrl}
              alt=""
              width={36}
              height={36}
            />
            Grafit{" "}
            <span className="gf-about-pronunciation">
              {ABOUT_NAME_PRONUNCIATION}
            </span>
          </h1>
          <p className="gf-about-intro">{ABOUT_INTRO}</p>
          <ul className="gf-bullet-list gf-about-meaning">
            {ABOUT_MEANING.map((entry) => (
              <li key={entry.term}>
                <strong>{entry.term}</strong>:{" "}
                {entry.description.map((part, index) =>
                  part.em ? <em key={index}>{part.text}</em> : part.text,
                )}
              </li>
            ))}
          </ul>
        </div>

        <section className="gf-about-section" aria-labelledby="about-features-title">
          <h2 id="about-features-title">{ABOUT_FEATURES_TITLE}</h2>
          <div className="gf-about-grid gf-about-features">
            {FEATURES.map((feature, index) => (
              <article
                className="gf-about-card gf-about-feature"
                key={feature.title}
                aria-labelledby={`about-feature-${index}`}
              >
                <span className="gf-about-icon" aria-hidden="true">
                  <Icon name={feature.icon} size={22} />
                </span>
                <h3 id={`about-feature-${index}`}>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="gf-about-grid">
          <section
            className="gf-about-card gf-about-limitations"
            aria-labelledby="about-limitations-title"
          >
            <div className="gf-about-card-heading">
              <span className="gf-about-icon is-warning" aria-hidden="true">
                <Icon name="warning" size={22} />
              </span>
              <h2 id="about-limitations-title">{ABOUT_LIMITATIONS_TITLE}</h2>
            </div>
            <ul className="gf-bullet-list">
              <li>{ABOUT_LIMITATIONS_PREREQUISITES}</li>
              <li>
                {ABOUT_LIMITATIONS_RECOMMENDATIONS}{" "}
                <strong>{ABOUT_LIMITATIONS_GUIDANCE}</strong>
              </li>
              <li>{ABOUT_LIMITATIONS_PROGRESS}</li>
            </ul>
          </section>

          <section
            className="gf-about-card gf-about-contributors"
            aria-labelledby="about-contributors-title"
          >
            <h2 id="about-contributors-title">{ABOUT_CONTRIBUTORS_TITLE}</h2>
            <div className="gf-contributor">
              <span className="gf-contributor-avatar" aria-hidden="true" />
              <div className="gf-contributor-copy">
                <h3>{ABOUT_CONTRIBUTOR_NAME}</h3>
                <p>{ABOUT_CONTRIBUTOR_ROLE}</p>
              </div>
              <a
                className="gf-contributor-github"
                href="https://github.com/athaurian"
                target="_blank"
                rel="noreferrer"
                aria-label={ABOUT_CONTRIBUTOR_LINK}
                title={ABOUT_GITHUB}
              >
                <Icon name="github" size={20} />
              </a>
            </div>
          </section>
        </div>

        <section
          className="gf-about-section gf-about-attributions"
          aria-labelledby="about-attributions-title"
        >
          <h2 id="about-attributions-title">{ABOUT_ATTRIBUTIONS_TITLE}</h2>
          <p className="gf-about-attributions-intro">
            {ABOUT_ATTRIBUTIONS_INTRO}
          </p>
          <a
            className="gf-about-card gf-about-reference"
            href="https://course.csui.dev"
            target="_blank"
            rel="noreferrer"
          >
            <img
              className="gf-about-reference-icon gf-about-reference-icon-courseviz"
              src={coursevizIcon}
              alt=""
              width={40}
              height={40}
            />
            <span className="gf-about-reference-copy">
              <span className="gf-about-reference-name">
                {ABOUT_REFERENCE_CS_UI}
              </span>
              <span className="gf-about-reference-description">
                {ABOUT_REFERENCE_CS_UI_DESCRIPTION}
              </span>
            </span>
            <Icon name="arrow-outward" size={18} />
          </a>
          <a
            className="gf-about-card gf-about-reference"
            href="https://algebrica.org"
            target="_blank"
            rel="noreferrer"
          >
            <img
              className="gf-about-reference-icon"
              src="https://algebrica.org/wp-content/themes/algebrica-dev/images/icon-algebrica.svg"
              alt=""
              width={40}
              height={40}
            />
            <span className="gf-about-reference-copy">
              <span className="gf-about-reference-name">
                {ABOUT_REFERENCE_ALGEBRICA}
              </span>
              <span className="gf-about-reference-description">
                {ABOUT_REFERENCE_ALGEBRICA_DESCRIPTION}
              </span>
            </span>
            <Icon name="arrow-outward" size={18} />
          </a>
          <a
            className="gf-about-card gf-about-reference"
            href="https://obsidian.md"
            target="_blank"
            rel="noreferrer"
          >
            <img
              className="gf-about-reference-icon"
              src="https://obsidian.md/favicon.svg"
              alt=""
              width={40}
              height={40}
            />
            <span className="gf-about-reference-copy">
              <span className="gf-about-reference-name">
                {ABOUT_REFERENCE_OBSIDIAN}
              </span>
              <span className="gf-about-reference-description">
                {ABOUT_REFERENCE_OBSIDIAN_DESCRIPTION}
              </span>
            </span>
            <Icon name="arrow-outward" size={18} />
          </a>
          <a
            className="gf-about-card gf-about-reference"
            href="https://roadmap.sh"
            target="_blank"
            rel="noreferrer"
          >
            <img
              className="gf-about-reference-icon"
              src="https://roadmap.sh/manifest/icon196.png"
              alt=""
              width={196}
              height={196}
            />
            <span className="gf-about-reference-copy">
              <span className="gf-about-reference-name">
                {ABOUT_REFERENCE_ROADMAP}
              </span>
              <span className="gf-about-reference-description">
                {ABOUT_REFERENCE_ROADMAP_DESCRIPTION}
              </span>
            </span>
            <Icon name="arrow-outward" size={18} />
          </a>
        </section>

        <section
          className="gf-about-section gf-about-appearance"
          aria-labelledby="about-appearance-title"
        >
          <h2 id="about-appearance-title">{ABOUT_APPEARANCE_TITLE}</h2>
          <label className="gf-about-theme-row">
            <span className="gf-about-theme-copy">
              <span className="gf-about-theme-label">{ABOUT_THEME_LABEL}</span>
              <span className="gf-about-theme-description">
                {ABOUT_THEME_DESCRIPTION}
              </span>
            </span>
            <md-switch
              className="gf-about-theme-switch"
              aria-label={ABOUT_THEME_LABEL}
              selected={theme === "light"}
              onChange={() =>
                onToggleTheme(theme === "light" ? "dark" : "light")
              }
            />
          </label>
        </section>

        <p className="gf-about-fonts">{ABOUT_FONTS}</p>
      </article>
    </div>
  );
}
